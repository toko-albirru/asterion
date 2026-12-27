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
 * Chest X-ray tab — Radiograph-to-Radiograph retrieval powered by
 * EmbeddingGemma for biomedicine on 2,737 open-access NIH ChestX-ray14 radiographs
 * (NIH Clinical Center public domain).
 */

import {h, clickable} from './dom.js';
import {
  LOCAL_BASE, localJson, localMatrix, regPacks, rowOf, simsTo, ordered, img,
} from './data.js';
import {icon} from './icons.js';
import {modal} from './ui.js';
import {ViewportState, zoomPane, openLightbox, inspectBtn} from './viewer.js';
import {openDetailModal, closeDetailModal} from './inspector.js';

const CX = {
  ready: null,
  loaded: false,
  exams: [],
  hay: [],
  emb: null,
  qi: 2395,      // Default: NIH ChestX-ray14 Cardiomegaly (00011312_000, 5/5 visual match)
  shown: 12,
  cur: null,
  dom: null,
  ctx: null,
};

const examNumber = (idx) => `Exam ${idx + 1}`;

function load() {
  return CX.ready || (CX.ready = (async () => {
    const [meta, packs] = await Promise.all([
      localJson('nih_cxr_metadata.json'),
      localJson('nih_cxr_packs.json'),
    ]);
    regPacks(packs, LOCAL_BASE);
    CX.exams = meta.exams || [];
    CX.emb = await localMatrix('nih_cxr_emb.bin', CX.exams.length);
    CX.hay = CX.exams.map((e, i) =>
      `${examNumber(i)} ${e.id} ${(e.findings || []).join(' ')}`.toLowerCase());
    if (!CX.exams[CX.qi]) CX.qi = 0;
    CX.loaded = true;
  })());
}

export function prefetch() { return load().catch(() => {}); }

function syncUrl() {
  if (!CX.ctx) return;
  CX.ctx.update({q: CX.qi});
}

function computeRank(qi) {
  const qv = rowOf(CX.emb, qi);
  const scores = simsTo(CX.emb, qv);
  const order = ordered(scores, (i) => i === qi);
  return {scores, order};
}

function refresh() {
  CX.cur = computeRank(CX.qi);
  drawLeft();
  drawStage();
}

export function setQuery(idx) {
  CX.qi = idx;
  CX.shown = 12;
  syncUrl();
  refresh();
}

export function randomQuery() {
  setQuery(Math.floor(Math.random() * CX.exams.length));
}

function cxrPlate(idx) {
  const e = CX.exams[idx];
  return h('div', {class: 'plate'},
      h('div', {class: 'plate-frame plate-cxr'},
          img(e.rel, `${examNumber(idx)} chest X-ray`),
          inspectBtn(() => openLightbox([{rel: e.rel, label: `Frontal X-ray (${e.id})`}], 0, examNumber(idx)), `Inspect ${examNumber(idx)} full screen`)),
      h('div', {class: 'plate-caption-stack'},
          h('div', {class: 'plate-subrow'},
              h('span', {class: 'plate-title'}, examNumber(idx)),
              h('span', {class: 'spacer'}),
              h('span', {}, e.id))));
}

/* ---------------- Modals: Exam Browser & Centered Detail Modal ---------------- */

export function openBrowser() {
  let fFilter = 'All';
  let needle = '';
  let limit = 40;

  const FINDINGS = [
    'All', 'Cardiomegaly', 'Fracture', 'Pneumothorax', 'Pulmonary Edema',
    'Airspace Opacity', 'Pleural Effusion', 'Atelectasis', 'Consolidation',
  ];

  const searchInput = h('input', {
    type: 'search',
    class: 'browser-search',
    placeholder: 'Search by exam number, NIH image ID, or finding',
    'aria-label': 'Filter chest X-ray exams',
  });
  const countEl = h('span', {class: 'browser-count'});
  const chipsEl = h('div', {class: 'browser-chips'});
  const grid = h('div', {class: 'cxr-atlas'});
  const bodyEl = h('div', {class: 'browser-body'}, grid);

  let close = () => {};
  const choose = (idx) => { close(); setQuery(idx); };

  const drawChips = () => {
    chipsEl.replaceChildren(...FINDINGS.map((f) => h('button', {
      class: `browser-chip ${fFilter === f ? 'is-active' : ''}`,
      onclick: () => { fFilter = f; limit = 40; drawChips(); drawList(); },
    }, f === 'All' ? `All (${CX.exams.length.toLocaleString()})` : f)));
  };

  const drawList = () => {
    const q = needle.trim().toLowerCase();
    const matches = [];
    for (let i = 0; i < CX.exams.length; i++) {
      const e = CX.exams[i];
      if (fFilter !== 'All' && !(e.findings || []).includes(fFilter)) continue;
      if (q && !CX.hay[i].includes(q)) continue;
      matches.push(i);
    }

    countEl.textContent = `Showing ${Math.min(matches.length, limit).toLocaleString()} of ${matches.length.toLocaleString()} exams`;

    grid.replaceChildren(...matches.slice(0, limit).map((idx) => {
      const plate = cxrPlate(idx);
      clickable(plate, () => choose(idx));
      return plate;
    }));

    const more = matches.length > limit ?
        h('div', {class: 'load-more-row'},
            h('button', {class: 'btn-secondary btn-sm', onclick: () => { limit += 40; drawList(); }},
                `Show more exams (${(matches.length - limit).toLocaleString()} remaining)`)) :
        null;
    bodyEl.replaceChildren(grid, ...(more ? [more] : []));
  };

  searchInput.addEventListener('input', () => { needle = searchInput.value; limit = 40; drawList(); });

  const box = h('div', {class: 'browser-modal is-wide', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Choose a chest X-ray'},
      h('div', {class: 'browser-head'},
          h('div', {},
              h('h2', {}, 'Choose a chest X-ray'),
              h('p', {class: 'small muted'}, `Select any frontal radiograph across ${CX.exams.length.toLocaleString()} open-access NIH ChestX-ray14 exams.`)),
          h('span', {class: 'spacer'}),
          h('button', {class: 'btn-secondary btn-sm', onclick: () => choose(Math.floor(Math.random() * CX.exams.length))}, 'Random exam'),
          h('button', {class: 'btn-icon ghost', 'aria-label': 'Close', onclick: () => close()}, icon('close'))),
      h('div', {class: 'browser-filters'},
          h('div', {class: 'browser-filter-row'},
              h('div', {class: 'search-input-wrap'}, icon('search', 'icon-sm'), searchInput),
              countEl),
          chipsEl,
          h('div', {class: 'browser-note'},
              'Finding filters use NIH ChestX-ray14 NLP-mined report labels and Majkowska et al. radiologist-adjudicated labels; dataset labels may contain noise.')),
      bodyEl);

  close = modal(box);
  drawChips();
  drawList();
  searchInput.focus();
}

export function openMatchModal(pos) {
  openDetailModal(pos, CX.cur.order.length, (k, viewMode) => {
    const idx = CX.cur.order[k];
    const e = CX.exams[idx];
    const qe = CX.exams[CX.qi];

    if (viewMode === 'compare') {
      const vp = new ViewportState();
      const col = (heading, item, num) => {
        const openFull = () => openLightbox([{rel: item.rel, label: `Frontal X-ray (${item.id})`}], 0, num);
        const zp = zoomPane(vp, item.rel, {alt: `${num} chest X-ray`, onClick: openFull});
        const labelsEl = h('div', {class: 'sheet-block', style: 'margin-top:12px'},
            h('div', {class: 'sheet-heading'}, 'Dataset labels (NIH text-mined)'),
            item.findings && item.findings.length ?
                h('div', {class: 'finding-pills'},
                    item.findings.map((f) => h('span', {class: 'finding-pill'}, f))) :
                h('p', {class: 'small muted'}, 'No listed findings in subset table'));
        return h('div', {class: 'compare-pane'},
            h('div', {class: 'sheet-title-lg'}, `${heading}: ${num}`),
            h('p', {class: 'small muted'}, `NIH ID ${item.id}`),
            h('div', {class: 'compare-film'}, zp.el),
            labelsEl);
      };
      return {
        title: examNumber(idx),
        primaryAction: {label: 'Search with this exam', onClick: () => setQuery(idx)},
        body: h('div', {class: 'compare-split'},
            col('Query exam', qe, examNumber(CX.qi)),
            col('Selected match', e, examNumber(idx))),
      };
    }

    const vp = new ViewportState();
    const openFull = () => openLightbox([{rel: e.rel, label: `Frontal X-ray (${e.id})`}], 0, examNumber(idx));
    const zp = zoomPane(vp, e.rel, {alt: `${examNumber(idx)} chest X-ray`, onClick: openFull});

    const viewer = h('div', {class: 'detail-viewer'},
        h('div', {class: 'viewer-top-bar'},
            h('span', {class: 'film-btn is-static'}, 'Frontal X-ray'),
            h('span', {class: 'film-btn is-static'}, examNumber(idx))),
        h('div', {class: 'detail-viewer-stage'}, zp.el),
        h('div', {class: 'viewer-bottom-bar'},
            h('span', {class: 'film-btn is-static'}, 'Click image for full screen'),
            h('button', {
              class: 'film-btn',
              onclick: openFull,
            }, '⤢ Full screen')));

    const sheet = h('div', {class: 'detail-sheet'},
        h('div', {class: 'sheet-block'},
            h('div', {class: 'sheet-title-lg'}, examNumber(idx)),
            h('p', {class: 'small muted'}, `Frontal chest radiograph (NIH ID ${e.id})`)),
        h('div', {class: 'sheet-block'},
            h('div', {class: 'sheet-heading'}, 'Dataset labels (NIH text-mined)'),
            e.findings && e.findings.length ?
                h('div', {class: 'finding-pills'},
                    e.findings.map((f) => h('span', {class: 'finding-pill'}, f))) :
                h('p', {class: 'small muted'}, 'No listed findings in subset table'),
            h('p', {class: 'xs subtle', style: 'margin-top:8px'},
                'Labels come from NIH ChestX-ray14 NLP report mining and Majkowska et al. radiologist adjudication; dataset labels may contain noise.')),
        h('p', {class: 'xs subtle', style: 'margin-top:auto'},
            'Source: NIH ChestX-ray14 (NIH Clinical Center, public domain; ',
            h('a', {href: 'https://doi.org/10.1109/CVPR.2017.369', target: '_blank', rel: 'noopener noreferrer'}, 'Wang et al., 2017'),
            '; ',
            h('a', {href: 'https://doi.org/10.1148/radiol.2019191293', target: '_blank', rel: 'noopener noreferrer'}, 'Majkowska et al., 2020'),
            ').'));

    return {
      title: examNumber(idx),
      primaryAction: {
        label: 'Search with this exam',
        onClick: () => setQuery(idx),
      },
      body: h('div', {class: 'detail-split'}, viewer, sheet),
    };
  });
}

/* ---------------- Draw Workspace ---------------- */

function drawLeft() {
  const q = CX.exams[CX.qi];

  const queryTile = h('div', {class: 'cxr-view-tile is-on', style: 'cursor:zoom-in'},
      img(q.rel, `${examNumber(CX.qi)} chest X-ray`),
      inspectBtn(() => openLightbox([{rel: q.rel, label: `Frontal X-ray (${q.id})`}], 0, examNumber(CX.qi)), `Inspect ${examNumber(CX.qi)} full screen`),
      h('span', {class: 'film-label'}, 'Frontal X-ray'));
  clickable(queryTile, () => openLightbox([{rel: q.rel, label: `Frontal X-ray (${q.id})`}], 0, examNumber(CX.qi)));
  const viewTiles = h('div', {class: 'cxr-query-views count-1', id: 'cxr-view-tiles'}, queryTile);

  CX.dom.left.replaceChildren(
      h('div', {class: 'query-top-bar'},
          h('div', {class: 'query-top-meta'},
              h('span', {class: 'report-id-badge'}, examNumber(CX.qi)),
              h('span', {class: 'xs subtle'}, `NIH ID ${q.id}`)),
          h('div', {class: 'query-actions'},
              h('button', {class: 'btn-primary', id: 'cxr-browse-btn', onclick: openBrowser}, 'Select query exam'),
              h('button', {class: 'btn-secondary', onclick: randomQuery}, 'Random query exam'))),
      h('div', {class: 'query-top-body'},
          h('div', {class: 'query-media-col'}, viewTiles),
          h('div', {class: 'query-info-col'},
              h('div', {class: 'clinical-context-card'},
                  h('div', {class: 'context-row'},
                      h('div', {class: 'context-label'}, 'Dataset labels (NIH text-mined)'),
                      q.findings && q.findings.length ?
                          h('div', {class: 'finding-pills', style: 'margin-top:6px'},
                              q.findings.map((f) => h('span', {class: 'finding-pill'}, f))) :
                          h('div', {class: 'context-val'}, 'No listed findings in subset table')),
                  h('div', {class: 'context-note'},
                      'Labels come from NIH ChestX-ray14 NLP report mining and Majkowska et al. radiologist adjudication; dataset labels may contain noise.')))));
}

function drawStage() {
  const grid = h('div', {class: 'cxr-atlas', id: 'cxr-results'},
      CX.cur.order.slice(0, CX.shown).map((idx, pos) => {
        const plate = cxrPlate(idx);
        clickable(plate, () => openMatchModal(pos));
        return plate;
      }));

  const more = CX.cur.order.length > CX.shown ?
      h('div', {class: 'load-more-row'},
          h('button', {
            class: 'btn-secondary',
            onclick: () => { CX.shown += 12; drawStage(); },
          }, `Show more (${(CX.cur.order.length - CX.shown).toLocaleString()} remaining)`)) :
      null;

  CX.dom.stage.replaceChildren(
      h('div', {class: 'results-header'},
          h('div', {},
              h('h1', {class: 'results-title'}, `Chest X-rays most similar to ${examNumber(CX.qi)}`),
              h('p', {class: 'results-sub'}, `Ranked across ${(CX.exams.length - 1).toLocaleString()} open-access NIH ChestX-ray14 radiographs using pixel embeddings. Select any exam to zoom or compare side by side.`))),
      grid,
      more);
}

export async function mount(host, params, ctx) {
  await load();
  closeDetailModal();
  CX.ctx = ctx;

  const qi = Number(params.q ?? params.study);
  if ((params.q != null || params.study != null) && CX.exams[qi]) {
    CX.qi = qi;
  }
  CX.shown = 12;

  const left = h('aside', {class: 'query-sheet', id: 'cxr-left'});
  const stage = h('section', {class: 'results-stage', id: 'cxr-stage'});
  CX.dom = {left, stage};

  host.replaceChildren(h('div', {class: 'atlas-layout'}, left, stage));
  syncUrl();
  refresh();
}

export const debug = {state: () => CX, setQuery, openMatchModal, openBrowser};
