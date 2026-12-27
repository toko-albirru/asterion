/**
 * @license
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * Mammography tab — Multi-view Exam & Hospital Radiology Report retrieval
 * powered by EmbeddingGemma for biomedicine on 326 open-access CDD-CESM exams
 * (1,003 views + 326 hospital radiology reports; TCIA 10.7937/29kw-ae92, CC BY 4.0).
 *
 * Users can search either by mammogram views (any subset of the 4 views)
 * or by the written radiology report (mutually exclusive toggle).
 */

import {h, clickable} from './dom.js';
import {
  LOCAL_BASE, localJson, localMatrix, regPacks, rowOf, avgVectors, simsTo, ordered, img, once,
} from './data.js';
import {icon} from './icons.js';
import {modal, toast} from './ui.js';
import {ViewportState, zoomPane, openLightbox, inspectBtn} from './viewer.js';
import {openDetailModal, closeDetailModal} from './inspector.js';

const HANG_PRIORITY = {R_CC: 0, L_CC: 1, R_MLO: 2, L_MLO: 3};

const BIRADS_INFO = {
  1: {short: 'BI-RADS 1', meaning: 'Negative', detail: 'BI-RADS 1 (Negative): normal screening exam with no suspicious findings.'},
  2: {short: 'BI-RADS 2', meaning: 'Benign', detail: 'BI-RADS 2 (Benign): definite non-cancerous finding such as a cyst or benign calcification.'},
  3: {short: 'BI-RADS 3', meaning: 'Probably benign', detail: 'BI-RADS 3 (Probably benign): >98% likelihood of benignity; short-interval follow-up recommended.'},
  4: {short: 'BI-RADS 4', meaning: 'Suspicious', detail: 'BI-RADS 4 (Suspicious abnormality): tissue biopsy should be considered.'},
  5: {short: 'BI-RADS 5', meaning: 'Highly suggestive', detail: 'BI-RADS 5 (Highly suggestive of malignancy): >95% probability of malignancy.'},
  6: {short: 'BI-RADS 6', meaning: 'Known malignancy', detail: 'BI-RADS 6 (Known biopsy-proven malignancy).'},
};

const DENSITY_INFO = {
  A: {short: 'Almost entirely fatty', detail: 'Mostly fatty tissue; small lesions are easiest to see.'},
  B: {short: 'Scattered fibroglandular', detail: 'Scattered areas of dense glandular tissue.'},
  C: {short: 'Heterogeneously dense', detail: 'Dense tissue that may obscure small masses.'},
  D: {short: 'Extremely dense', detail: 'Very dense tissue that lowers mammography sensitivity.'},
};

const ST = {
  ready: null,
  loaded: false,
  exams: [],
  parsedReports: [],
  hay: [],
  embViews: null,
  embAllImg: null,
  embRep: null,
  qi: 1,         // Default: P3 (4-view bilateral, BI-RADS 5, Density C, full report)
  sel: [],
  shown: 10,
  cur: null,
  dom: null,
  ctx: null,
};

const examNumber = (idx) => `Exam ${idx + 1}`;
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

function sortViews(views) {
  return [...views].sort((a, b) => {
    const pa = HANG_PRIORITY[a.key] ?? 99;
    const pb = HANG_PRIORITY[b.key] ?? 99;
    return pa - pb || a.key.localeCompare(b.key);
  });
}

function viewSide(key) {
  return String(key || '').startsWith('R') ? 'right' : 'left';
}

function allViewKeys(exam) {
  return exam.views.map((v) => v.key);
}

function cleanCddSection(text) {
  return String(text || '')
      .replace(/^PATIENT\s+NO\.?\s*\d+\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim();
}

function parseCddReport(raw) {
  let t = cleanCddSection(raw);
  if (!t) return {opinion: '', dm: '', cesm: '', excerpt: ''};
  let cesm = '';
  const cesmRe = /CONTRAST[\s-]*ENHANCED\s+SPECTRAL\s+MAMMOGRAPHY\s+REVEALED\s*:?\s*/i;
  const cesmM = t.match(cesmRe);
  if (cesmM) {
    cesm = t.slice(cesmM.index + cesmM[0].length).trim();
    t = t.slice(0, cesmM.index).trim();
  }
  let opinion = '';
  const opRe = /\bOPINION\s*:?\s*/i;
  const opM = t.match(opRe);
  if (opM) {
    opinion = t.slice(opM.index + opM[0].length).trim();
    t = t.slice(0, opM.index).trim();
  }
  const dm = t.replace(/^(?:DIGITALIZED|DIGITAL)\s+LOW\s+DOSE\s+SOFT\s+TISSUE\s+MAMMOGRAPHY\s+REVEALED\s*:?\s*/i, '').trim();
  const excerpt = opinion || dm || cesm;
  return {opinion, dm, cesm, excerpt};
}

function renderCddReport(parsed) {
  const blocks = [];
  if (parsed.opinion) {
    blocks.push(h('div', {class: 'report-block'},
        h('div', {class: 'report-sec-label'}, 'Opinion'),
        h('p', {class: 'report-find-para'}, parsed.opinion)));
  }
  if (parsed.dm) {
    blocks.push(h('div', {class: 'report-block'},
        h('div', {class: 'report-sec-label'}, 'Mammography'),
        h('p', {class: 'report-find-para'}, parsed.dm)));
  }
  if (parsed.cesm) {
    blocks.push(h('div', {class: 'report-block'},
        h('div', {class: 'report-sec-label'}, 'Contrast-enhanced (CESM)'),
        h('p', {class: 'report-find-para'}, parsed.cesm)));
  }
  return h('div', {class: 'report-structured'}, ...blocks);
}

function sliceMatrix(M, keepIndices) {
  const d = M.d;
  const rows = keepIndices.length;
  const m = new Float32Array(rows * d);
  for (let i = 0; i < rows; i++) {
    m.set(rowOf(M, keepIndices[i]), i * d);
  }
  return {m, rows, d};
}

function load() {
  return ST.ready || (ST.ready = (async () => {
    const [meta, packs, viewsInfo] = await Promise.all([
      localJson('cdd_metadata.json'),
      localJson('cdd_packs.json'),
      localJson('cdd_emb_views.json'),
    ]);
    regPacks(packs, LOCAL_BASE);
    const allExams = (meta.exams || []).map((e) => ({...e, views: sortViews(e.views || [])}));
    const nExams = allExams.length;
    const nViews = Array.isArray(viewsInfo) ? viewsInfo.length :
        allExams.reduce((acc, e) => acc + e.views.length, 0);

    const [embViews, embAllImg, embRep] = await Promise.all([
      localMatrix('cdd_emb_views.bin', nViews),
      localMatrix('cdd_emb_all_img.bin', nExams),
      localMatrix('cdd_emb_rep.bin', nExams),
    ]);

    // Restrict to complete 4-view bilateral exams (191 exams) to eliminate view-count skew.
    const keepIdx = [];
    const filtered = [];
    for (let i = 0; i < allExams.length; i++) {
      if (allExams[i].views.length === 4) {
        keepIdx.push(i);
        filtered.push(allExams[i]);
      }
    }
    ST.exams = filtered;
    ST.embViews = embViews;
    ST.embAllImg = sliceMatrix(embAllImg, keepIdx);
    ST.embRep = sliceMatrix(embRep, keepIdx);
    ST.parsedReports = ST.exams.map((e) => parseCddReport(e.report || ''));
    ST.hay = ST.exams.map((e, i) =>
      `${examNumber(i)} ${e.id || ''} bi-rads ${e.birads || ''} density ${e.density || ''} ${e.report || ''}`.toLowerCase());
    if (!ST.exams[ST.qi]) ST.qi = 0;
    ST.loaded = true;
  })());
}

export function prefetch() { return load().catch(() => {}); }

function describeSelection(exam, sel) {
  const hasRep = sel.includes('rep');
  if (hasRep) {
    return {label: 'radiology report only', shortActive: 'Report only'};
  }
  const activeViews = exam.views.filter((v) => sel.includes(v.key));
  const allViews = activeViews.length === exam.views.length;
  const n = exam.views.length;
  if (allViews) {
    return {
      label: n === 1 ? '1 mammogram view' : `all ${n} mammogram views`,
      shortActive: n === 1 ? '1 view active' : `All ${n} views active`,
    };
  }
  const names = activeViews.map((v) => v.label).join(' + ');
  return {
    label: names,
    shortActive: `${activeViews.length} of ${n} view${activeViews.length === 1 ? '' : 's'} active`,
  };
}

function syncUrl() {
  if (!ST.ctx) return;
  const q = ST.exams[ST.qi];
  const isAllViews = sameSet(ST.sel, allViewKeys(q));
  ST.ctx.update({q: ST.qi, use: isAllViews ? '' : ST.sel.join('.')});
}

function matchedViewMatrix(activeKeys) {
  const key = `mammo_mv:${activeKeys.join('.')}:img`;
  return once(key, () => {
    const rows = ST.exams.length;
    const d = ST.embViews.d;
    const m = new Float32Array(rows * d);
    for (let j = 0; j < rows; j++) {
      const ex = ST.exams[j];
      const matched = ex.views.filter((v) => activeKeys.includes(v.key));
      const useViews = matched.length ? matched : ex.views;
      const vecs = useViews.map((v) => rowOf(ST.embViews, v.view_emb_idx));
      const v = vecs.length === 1 ? vecs[0] : avgVectors(vecs);
      m.set(v, j * d);
    }
    return {m, rows, d};
  });
}

function computeRank(qi, sel) {
  const q = ST.exams[qi];
  const hasRep = sel.includes('rep');
  const activeViews = hasRep ? [] : q.views.filter((v) => sel.includes(v.key));
  const allViews = activeViews.length === q.views.length;

  let qv;
  let targetMat;

  if (hasRep) {
    qv = rowOf(ST.embRep, qi);
    targetMat = ST.embRep;
  } else if (allViews && q.views.length >= 4) {
    // Full 4-view bilateral exam: use native multi-view sequence-fusion embeddings.
    qv = rowOf(ST.embAllImg, qi);
    targetMat = ST.embAllImg;
  } else {
    // Any 1-3 view subset permutation: match apples-to-apples against
    // the same view keys across all exams in the corpus.
    const activeKeys = activeViews.map((v) => v.key);
    const vecs = activeViews.map((v) => rowOf(ST.embViews, v.view_emb_idx));
    qv = vecs.length === 1 ? vecs[0] : avgVectors(vecs);
    targetMat = matchedViewMatrix(activeKeys);
  }

  const scores = simsTo(targetMat, qv);
  const order = ordered(scores, (i) => i === qi);
  return {scores, order};
}

function refresh() {
  ST.cur = computeRank(ST.qi, ST.sel);
  drawLeft();
  drawStage();
}

export function setQuery(idx) {
  ST.qi = idx;
  ST.sel = allViewKeys(ST.exams[idx]);
  ST.shown = 10;
  syncUrl();
  refresh();
}

export function setQueryMode(mode) {
  const q = ST.exams[ST.qi];
  const next = mode === 'rep' ? ['rep'] : allViewKeys(q);
  if (sameSet(ST.sel, next)) return;
  ST.sel = next;
  ST.shown = 10;
  syncUrl();
  refresh();
}

export function toggleInput(id) {
  const q = ST.exams[ST.qi];
  const viewKeys = allViewKeys(q);
  if (id === 'rep') {
    ST.sel = ST.sel.includes('rep') ? viewKeys : ['rep'];
    ST.shown = 10;
    syncUrl();
    refresh();
    return;
  }
  if (ST.sel.includes('rep')) {
    ST.sel = [id];
    ST.shown = 10;
    syncUrl();
    refresh();
    return;
  }
  const has = ST.sel.includes(id);
  if (has && ST.sel.length === 1) {
    toast('Keep at least one view active, or switch to the radiology report.');
    return;
  }
  const next = has ? ST.sel.filter((x) => x !== id) : [...ST.sel, id];
  ST.sel = viewKeys.filter((x) => next.includes(x));
  ST.shown = 10;
  syncUrl();
  refresh();
}

export function randomExam() {
  setQuery(Math.floor(Math.random() * ST.exams.length));
}

function mammoStrip(exam, compact = false) {
  const shown = exam.views.slice(0, 4);
  const makeImg = (v, center = false) => {
    const el = img(v.rel, v.label);
    if (center) {
      el.style.objectPosition = 'center';
    } else {
      el.classList.add(viewSide(v.key) === 'right' ? 'side-R' : 'side-L');
    }
    return el;
  };
  if (shown.length === 4) {
    return h('div', {class: `mammo-strip ${compact ? 'is-compact' : ''}`},
        makeImg(shown[0]),
        makeImg(shown[1]),
        h('div', {class: 'mammo-divider'}),
        makeImg(shown[2]),
        makeImg(shown[3]));
  }
  const single = shown.length === 1;
  return h('div', {
    class: `mammo-strip ${compact ? 'is-compact' : ''}`,
    style: `grid-template-columns: repeat(${Math.max(1, shown.length)}, minmax(0, 1fr))`,
  }, shown.map((v) => makeImg(v, single)));
}

function mammoCardFrame(exam, idx) {
  return h('div', {class: 'plate-frame plate-mammo'},
      mammoStrip(exam, true),
      inspectBtn(
          () => openLightbox(exam.views.map((v) => ({rel: v.rel, label: v.label})), 0, examNumber(idx)),
          `Inspect ${examNumber(idx)} full screen`));
}

function biradsCaption(exam) {
  return exam.birads ? `BI-RADS ${exam.birads}` : `${exam.views.length} views`;
}

/* ---------------- Modals: Exam Browser & Centered Detail Modal ---------------- */

export function openBrowser() {
  let filter = 'All';
  let densityFilter = 'All';
  let needle = '';
  let limit = 30;

  const CHIPS = [
    ['All', `All (${ST.exams.length})`],
    ['b1', 'BI-RADS 1'],
    ['b2', 'BI-RADS 2'],
    ['b3', 'BI-RADS 3'],
    ['b4', 'BI-RADS 4'],
    ['b5', 'BI-RADS 5'],
    ['b6', 'BI-RADS 6'],
  ];

  const searchInput = h('input', {
    type: 'search',
    class: 'browser-search',
    placeholder: 'Search by report findings (e.g. mass, calcification, cyst, distortion) or exam number',
    'aria-label': 'Filter mammography exams',
  });
  const dSelect = h('select', {class: 'select-field', 'aria-label': 'Filter by breast density'},
      h('option', {value: 'All'}, 'All densities'),
      ...['A', 'B', 'C', 'D'].map((d) => h('option', {value: d}, `Density ${d}`)));
  const countEl = h('span', {class: 'browser-count'});
  const chipsEl = h('div', {class: 'browser-chips'});
  const grid = h('div', {class: 'wide-atlas'});
  const bodyEl = h('div', {class: 'browser-body'}, grid);

  let close = () => {};
  const choose = (idx) => { close(); setQuery(idx); };

  const drawChips = () => {
    chipsEl.replaceChildren(...CHIPS.map(([val, label]) => h('button', {
      class: `browser-chip ${filter === val ? 'is-active' : ''}`,
      onclick: () => { filter = val; limit = 30; drawChips(); drawList(); },
    }, label)));
  };

  const drawList = () => {
    const q = needle.trim().toLowerCase();
    const matches = [];
    for (let i = 0; i < ST.exams.length; i++) {
      const e = ST.exams[i];
      if (filter === '4v' && e.views.length < 4) continue;
      if (filter.startsWith('b') && String(e.birads) !== filter.slice(1)) continue;
      if (densityFilter !== 'All' && e.density !== densityFilter) continue;
      if (q && !ST.hay[i].includes(q)) continue;
      matches.push(i);
    }

    countEl.textContent = `Showing ${Math.min(matches.length, limit)} of ${matches.length} exams`;

    grid.replaceChildren(...matches.slice(0, limit).map((idx) => {
      const e = ST.exams[idx];
      const parsed = ST.parsedReports[idx];
      const metaRight = [biradsCaption(e), e.density ? `Density ${e.density}` : '', `${e.views.length}v`].filter(Boolean).join(' · ');
      const plate = h('div', {class: 'plate'},
          h('div', {class: 'plate-frame plate-mammo'},
              mammoStrip(e, true),
              inspectBtn(() => openLightbox(e.views.map((v) => ({rel: v.rel, label: v.label})), 0, examNumber(idx)), `Inspect ${examNumber(idx)} full screen`)),
          h('div', {class: 'plate-caption-stack'},
              h('div', {class: 'plate-subrow'},
                  h('span', {class: 'plate-title'}, examNumber(idx)),
                  h('span', {class: 'spacer'}),
                  h('span', {}, metaRight)),
              parsed.excerpt ? h('p', {class: 'picker-snippet'}, parsed.excerpt) : null));
      clickable(plate, () => choose(idx));
      return plate;
    }));

    const more = matches.length > limit ?
        h('div', {class: 'load-more-row'},
            h('button', {class: 'btn-secondary btn-sm', onclick: () => { limit += 30; drawList(); }},
                `Show more exams (${matches.length - limit} remaining)`)) :
        null;
    bodyEl.replaceChildren(grid, ...(more ? [more] : []));
  };

  searchInput.addEventListener('input', () => { needle = searchInput.value; limit = 30; drawList(); });
  dSelect.addEventListener('change', () => { densityFilter = dSelect.value; limit = 30; drawList(); });

  const box = h('div', {class: 'browser-modal is-wide', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Choose a mammography exam'},
      h('div', {class: 'browser-head'},
          h('div', {},
              h('h2', {}, 'Choose a mammography exam'),
              h('p', {class: 'small muted'}, `Filter and preview views and radiology reports across ${ST.exams.length} CDD-CESM exams (CC BY 4.0).`)),
          h('span', {class: 'spacer'}),
          h('button', {class: 'btn-secondary btn-sm', onclick: () => choose(Math.floor(Math.random() * ST.exams.length))}, 'Random exam'),
          h('button', {class: 'btn-icon ghost', 'aria-label': 'Close', onclick: () => close()}, icon('close'))),
      h('div', {class: 'browser-filters'},
          h('div', {class: 'browser-filter-row'},
              h('div', {class: 'search-input-wrap'}, icon('search', 'icon-sm'), searchInput),
              dSelect,
              countEl),
          chipsEl),
      bodyEl);

  close = modal(box);
  drawChips();
  drawList();
  searchInput.focus();
}

export function openMatchModal(pos) {
  let activeSlot = 0;
  let lastPos = pos;

  openDetailModal(pos, ST.cur.order.length, (k, viewMode) => {
    const idx = ST.cur.order[k];
    const e = ST.exams[idx];
    const qe = ST.exams[ST.qi];
    const eParsed = ST.parsedReports[idx];
    const qeParsed = ST.parsedReports[ST.qi];

    if (k !== lastPos) {
      lastPos = k;
      activeSlot = 0;
    }

    if (viewMode === 'compare') {
      const vp = new ViewportState();
      const col = (heading, exam, parsed, num) => {
        let curSlot = 0;
        const openFull = () => openLightbox(exam.views.map((vw) => ({rel: vw.rel, label: vw.label})), curSlot, num);
        const zp = zoomPane(vp, exam.views[0].rel, {alt: `${num} ${exam.views[0].label}`, onClick: openFull});
        const viewBar = exam.views.length > 1 ?
            h('div', {class: 'browser-chips'},
                exam.views.map((vw, vi) => h('button', {
                  type: 'button',
                  class: `browser-chip ${vi === 0 ? 'is-active' : ''}`,
                  onclick: () => {
                    curSlot = vi;
                    zp.set(vw.rel);
                    zp.image.alt = `${num} ${vw.label}`;
                    viewBar.querySelectorAll('.browser-chip').forEach((b, bi) => b.classList.toggle('is-active', bi === vi));
                  },
                }, vw.label))) :
            null;
        return h('div', {class: 'compare-pane'},
            h('div', {class: 'sheet-title-lg'}, `${heading}: ${num}`),
            h('p', {class: 'small muted'}, `${biradsCaption(exam)}${exam.density ? ` · Density ${exam.density}` : ''}`),
            viewBar,
            h('div', {class: 'compare-film'}, zp.el),
            renderCddReport(parsed));
      };
      return {
        title: examNumber(idx),
        primaryAction: {label: 'Search with this exam', onClick: () => setQuery(idx)},
        body: h('div', {class: 'compare-split'},
            col('Query exam', qe, qeParsed, examNumber(ST.qi)),
            col('Selected match', e, eParsed, examNumber(idx))),
      };
    }

    const slot = Math.min(activeSlot, e.views.length - 1);
    const curView = e.views[slot];
    const vp = new ViewportState();
    const openFull = () => openLightbox(e.views.map((vw) => ({rel: vw.rel, label: vw.label})), activeSlot, examNumber(idx));
    const zp = zoomPane(vp, curView.rel, {alt: `${examNumber(idx)} ${curView.label}`, onClick: openFull});

    const topControls = h('div', {style: 'display:flex;gap:6px;flex-wrap:wrap'},
        ...(e.views.length > 1 ?
            e.views.map((vw, vi) => h('button', {
              class: `film-btn ${vi === slot ? 'is-active' : ''}`,
              onclick: () => {
                activeSlot = vi;
                zp.set(e.views[vi].rel);
                topControls.querySelectorAll('.film-btn').forEach((b, bi) => b.classList.toggle('is-active', bi === vi));
              },
            }, vw.label)) :
            [h('span', {class: 'film-btn is-static'}, curView.label)]));

    const viewer = h('div', {class: 'detail-viewer'},
        h('div', {class: 'viewer-top-bar'}, topControls, h('span', {class: 'film-btn is-static'}, examNumber(idx))),
        h('div', {class: 'detail-viewer-stage'}, zp.el),
        h('div', {class: 'viewer-bottom-bar'},
            h('span', {class: 'film-btn is-static'}, 'Click image for full screen'),
            h('button', {
              class: 'film-btn',
              onclick: openFull,
            }, '⤢ Full screen')));

    const bInfo = BIRADS_INFO[e.birads];
    const dInfo = e.density ? DENSITY_INFO[e.density] : null;

    const sheet = h('div', {class: 'detail-sheet'},
        h('div', {class: 'sheet-block'},
            h('div', {class: 'sheet-title-lg'}, examNumber(idx)),
            h('p', {class: 'small muted'}, `${e.views.length} mammogram view${e.views.length === 1 ? '' : 's'} and hospital radiology report`)),
        bInfo ? h('div', {class: 'sheet-block'},
            h('div', {class: 'sheet-heading'}, 'Assessment'),
            h('p', {class: 'small'}, bInfo.detail),
            dInfo ? h('p', {class: 'small muted'}, `Density ${e.density} (${dInfo.short}): ${dInfo.detail}`) : null) : null,
        h('div', {class: 'sheet-block'},
            h('div', {class: 'sheet-heading'}, 'Radiology report'),
            renderCddReport(eParsed)),
        h('p', {class: 'xs subtle', style: 'margin-top:auto'},
            'Source: CDD-CESM (Khaled et al., ',
            h('a', {href: 'https://doi.org/10.7937/29kw-ae92', target: '_blank', rel: 'noopener noreferrer'}, 'TCIA 10.7937/29kw-ae92'),
            ', ',
            h('a', {href: 'https://creativecommons.org/licenses/by/4.0/', target: '_blank', rel: 'noopener noreferrer'}, 'CC BY 4.0'),
            ').'));

    return {
      title: examNumber(idx),
      primaryAction: {label: 'Search with this exam', onClick: () => setQuery(idx)},
      body: h('div', {class: 'detail-split'}, viewer, sheet),
    };
  });
}

/* ---------------- Draw Workspace ---------------- */

function drawLeft() {
  const q = ST.exams[ST.qi];
  const qParsed = ST.parsedReports[ST.qi];
  const viewKeys = allViewKeys(q);
  const spec = describeSelection(q, ST.sel);
  const repOn = ST.sel.includes('rep');
  const isAllViews = !repOn && sameSet(ST.sel, viewKeys);

  const tilesEl = h('div', {class: 'pacs-grid', id: 'mammo-tiles'},
      q.views.map((v, vi) => {
        const on = !repOn && ST.sel.includes(v.key);
        const tile = h('div', {
          class: `pacs-tile side-${viewSide(v.key)} ${on ? 'is-on' : 'is-off'}`,
          'aria-pressed': String(on),
          'aria-label': `${v.label}${on ? ', included in search' : ', excluded'}`,
        },
            img(v.rel, v.label),
            inspectBtn(() => openLightbox(q.views.map((vw) => ({rel: vw.rel, label: vw.label})), vi, examNumber(ST.qi)), `Inspect ${v.label} full screen`),
            h('span', {class: 'film-label'}, v.label));
        clickable(tile, () => toggleInput(v.key));
        return tile;
      }));

  const repTile = h('div', {
    class: `cxr-report-tile ${repOn ? 'is-on' : 'is-off'}`,
    id: 'mammo-report-tile',
    'aria-pressed': String(repOn),
    'aria-label': `Radiology report${repOn ? ', active search input' : ', click to search by report'}`,
  },
      h('div', {class: 'cxr-report-tile-head'},
          h('span', {class: 'cxr-report-tile-title'}, 'Radiology report'),
          h('span', {class: `cxr-toggle-pill ${repOn ? 'is-on' : ''}`}, repOn ? 'Active in search' : 'Search by report')),
      renderCddReport(qParsed));
  clickable(repTile, () => toggleInput('rep'));

  const modeSwitch = h('div', {class: 'segmented', role: 'group', 'aria-label': 'Query input mode', style: 'display:inline-flex;width:auto'},
      h('button', {
        type: 'button',
        class: !repOn ? 'is-active' : '',
        style: 'padding:5px 12px',
        onclick: () => setQueryMode('img'),
      }, 'Images'),
      h('button', {
        type: 'button',
        class: repOn ? 'is-active' : '',
        style: 'padding:5px 12px',
        onclick: () => setQueryMode('rep'),
      }, 'Report'));

  const bInfo = BIRADS_INFO[q.birads];
  const dInfo = q.density ? DENSITY_INFO[q.density] : null;

  ST.dom.left.replaceChildren(
      h('div', {class: 'query-top-bar'},
          h('div', {class: 'query-top-meta'},
              h('span', {class: 'report-id-badge'}, examNumber(ST.qi)),
              bInfo ? h('span', {class: 'query-heading'}, `${bInfo.short} (${bInfo.meaning})`) : null,
              modeSwitch),
          h('div', {class: 'query-actions'},
              h('button', {class: 'btn-primary', id: 'mammo-browse-btn', onclick: openBrowser}, 'Select query exam'),
              h('button', {class: 'btn-secondary', onclick: randomExam}, 'Random query exam'))),
      h('div', {class: `query-top-body ${q.views.length === 1 ? 'is-narrow-1' : q.views.length === 2 ? 'is-narrow-2' : ''}`},
          h('div', {class: 'query-media-col'},
              tilesEl,
              h('div', {class: 'subset-bar'},
                  h('span', {}, spec.shortActive),
                  isAllViews ?
                      h('span', {class: 'subtle'}, 'Click views to toggle, or switch to report') :
                      h('button', {class: 'btn-link', onclick: () => setQueryMode('img')}, `Use all ${q.views.length} views`))),
          h('div', {class: 'query-info-col'},
              repTile,
              (bInfo || dInfo) ? h('div', {class: 'clinical-context-card'},
                  bInfo ? h('div', {class: 'context-row'},
                      h('div', {class: 'context-label'}, 'Assessment'),
                      h('div', {class: 'context-val'}, bInfo.detail)) : null,
                  dInfo ? h('div', {class: 'context-row'},
                      h('div', {class: 'context-label'}, `Density ${q.density} (${dInfo.short})`),
                      h('div', {class: 'context-val'}, dInfo.detail)) : null) : null)));
}

function drawStage() {
  const q = ST.exams[ST.qi];
  const spec = describeSelection(q, ST.sel);

  const grid = h('div', {class: 'wide-atlas', id: 'mammo-results'},
      ST.cur.order.slice(0, ST.shown).map((idx, pos) => {
        const e = ST.exams[idx];
        const plate = h('div', {class: 'plate'},
            mammoCardFrame(e, idx, ST.parsedReports[idx]),
            h('div', {class: 'plate-caption-stack'},
                h('div', {class: 'plate-subrow'},
                    h('span', {class: 'plate-title'}, examNumber(idx)),
                    h('span', {class: 'spacer'}),
                    h('span', {}, biradsCaption(e)))));
        clickable(plate, () => openMatchModal(pos));
        return plate;
      }));

  const more = ST.cur.order.length > ST.shown ?
      h('div', {class: 'load-more-row'},
          h('button', {
            class: 'btn-secondary',
            onclick: () => { ST.shown += 10; drawStage(); },
          }, `Show more (${ST.cur.order.length - ST.shown} remaining)`)) :
      null;

  ST.dom.stage.replaceChildren(
      h('div', {class: 'results-header'},
          h('div', {},
              h('h1', {class: 'results-title'}, `Mammography exams most similar to ${examNumber(ST.qi)}`),
              h('p', {class: 'results-sub'}, `Ranked across ${ST.exams.length - 1} paired CDD-CESM exams using ${spec.label}. Select any exam to inspect its views and full radiology report.`))),
      grid,
      more);
}

export async function mount(host, params, ctx) {
  await load();
  closeDetailModal();
  ST.ctx = ctx;

  const qi = Number(params.q);
  if (params.q != null && ST.exams[qi]) ST.qi = qi;
  const q = ST.exams[ST.qi];
  const viewKeys = allViewKeys(q);
  if (params.use) {
    const parts = params.use.split('.');
    if (parts.length === 1 && parts[0] === 'rep') {
      ST.sel = ['rep'];
    } else {
      const parsed = viewKeys.filter((v) => parts.includes(v));
      ST.sel = parsed.length ? parsed : viewKeys;
    }
  } else {
    ST.sel = viewKeys;
  }
  ST.shown = 10;

  const left = h('aside', {class: 'query-sheet', id: 'mammo-left'});
  const stage = h('section', {class: 'results-stage', id: 'mammo-stage'});
  ST.dom = {left, stage};

  host.replaceChildren(h('div', {class: 'atlas-layout'}, left, stage));
  syncUrl();
  refresh();
}

export const debug = {state: () => ST, setQuery, toggleInput, openMatchModal, openBrowser};
