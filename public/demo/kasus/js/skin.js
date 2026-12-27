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
 * Dermatology tab (v7 clinical atlas, SCIN v1.0.0, SCIN Data Use License):
 *   - Left query sheet with clickable multi-photo tiles (all 7 subsets work)
 *     plus concise clinical presentation summary
 *   - Large 2-column frameless multi-photo plates with differential & site context
 *   - Spacious centered modal on click (zoomable photos, dermatologist differential,
 *     patient-reported presentation, and Compare with query)
 */

import {h, clickable} from './dom.js';
import {J, localJson, localMatrix, state, matrix, rowOf, simsTo, ordered, avgVectors, regPacks, img, once} from './data.js';
import {icon} from './icons.js';
import {modal, toast} from './ui.js';
import {openDetailModal, closeDetailModal} from './inspector.js';
import {ViewportState, zoomPane, openLightbox, inspectBtn} from './viewer.js';

const FST_NAMES = {
  FST1: 'Fitzpatrick I',
  FST2: 'Fitzpatrick II',
  FST3: 'Fitzpatrick III',
  FST4: 'Fitzpatrick IV',
  FST5: 'Fitzpatrick V',
  FST6: 'Fitzpatrick VI',
};

const caseNumber = (idx) => `Case ${idx + 1}`;
const allPhotoIds = (c) => c.photos.map((p) => String(p.index));
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

function describeSelection(c, sel) {
  const hasSym = sel.includes('sym');
  if (hasSym) {
    return {
      photoIds: [],
      hasSym: true,
      key: 'sym',
      label: 'reported presentation only',
      shortActive: 'Presentation only',
      averaged: false,
    };
  }
  const allP = allPhotoIds(c);
  const photoIds = allP.filter((x) => sel.includes(x));
  const photoKey = photoIds.length === allP.length ? 'all' :
      photoIds.length === 1 ? `photo${photoIds[0]}` :
      `avg_${photoIds.join('.')}`;
  let label;
  let shortActive;
  if (photoIds.length === allP.length) {
    label = c.numPhotos === 1 ? '1 photograph' : `all ${c.numPhotos} photos`;
    shortActive = c.numPhotos === 1 ? '1 photo active' : `All ${c.numPhotos} photos active`;
  } else if (photoIds.length === 1) {
    const idx = allP.indexOf(photoIds[0]);
    label = (c.shots[idx] || `photo ${photoIds[0]}`).toLowerCase();
    shortActive = `1 of ${c.numPhotos} photos active`;
  } else {
    label = `${photoIds.length} of ${c.numPhotos} photos`;
    shortActive = `${photoIds.length} of ${c.numPhotos} photos active`;
  }
  return {
    photoIds,
    hasSym: false,
    key: photoKey,
    label,
    shortActive,
    averaged: photoIds.length > 1 && photoIds.length < allP.length,
  };
}

function nextSelection(c, sel, id) {
  const allP = allPhotoIds(c);
  if (id === 'sym') {
    return sel.includes('sym') ? allP : ['sym'];
  }
  if (sel.includes('sym')) {
    return [id];
  }
  const norm = (xs) => allP.filter((x) => xs.includes(x));
  if (sel.includes(id)) {
    const next = sel.filter((x) => x !== id);
    if (!next.length) return sel;
    return norm(next);
  }
  return norm([...sel, id]);
}

const ST = {
  ready: null,
  cases: [],
  allConds: [],
  allBodySites: [],
  qi: 0,
  sel: [],
  cur: null,
  shown: 10,
  ctx: null,
  host: null,
  dom: null,
};

function load() {
  return ST.ready || (ST.ready = (async () => {
    const ds = state.manifest.datasets.skin;
    const [meta, idx, details] = await Promise.all([
      J(ds.files.metadata),
      J(ds.files.packIndex),
      localJson('scin_details.json').catch(() => null),
    ]);
    regPacks(idx);
    const detList = details && details.cases ? details.cases : [];
    const condCounts = new Map();
    const siteCounts = new Map();

    ST.cases = meta.cases.map((c, i) => {
      const d = detList[i] || {};
      const weighted = Array.isArray(d.w) && d.w.length ?
          d.w :
          c.conditions.map((name) => [name, c.conditions.length ? +(1 / c.conditions.length).toFixed(2) : 0]);
      const primary = weighted.length ? weighted[0][0] : 'Unlabeled presentation';
      const condNames = weighted.map((x) => x[0]);
      const body = d.b || [];
      for (const b of body) siteCounts.set(b, (siteCounts.get(b) || 0) + 1);
      const textures = d.t || [];
      const symptoms = d.s || [];
      const otherSymptoms = d.o || [];
      const shots = d.sh && d.sh.length === c.numPhotos ? d.sh : c.photos.map((p) => `Photo ${p.index}`);
      if (weighted.length) condCounts.set(primary, (condCounts.get(primary) || 0) + 1);
      const searchText = [
        caseNumber(i), ...body, ...textures, ...symptoms, ...otherSymptoms, d.d || '', d.c || '',
      ].join(' ').toLowerCase();
      return {
        ...c,
        caseIndex: i,
        weighted,
        primary,
        condNames,
        body,
        textures,
        symptoms,
        otherSymptoms,
        duration: d.d || '',
        category: d.c || '',
        age: d.a || '',
        sex: d.x || '',
        fst: d.f || '',
        mst: d.m || null,
        shots,
        searchText,
      };
    });

    ST.allConds = [...condCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    ST.allBodySites = [...siteCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    // Default to Case 42 (3-photo hand presentation with rich symptoms & 5/5 visual/clinical coherence)
    ST.qi = ST.cases[41] ? 41 : 0;
    ST.sel = allPhotoIds(ST.cases[ST.qi]);
  })());
}

export function prefetch() {
  return load().then(() => {
    const ds = state.manifest.datasets.skin;
    const n = ds.counts.cases;
    return Promise.all([
      matrix(ds.files.embeddings.all, n),
      localMatrix('scin_emb_sym.bin', n),
    ]);
  }).catch(() => {});
}

function rank(spec) {
  const ds = state.manifest.datasets.skin;
  return once(`rank:skin:${ST.qi}:${spec.key}`, async () => {
    const n = ds.counts.cases;
    let qVec;
    let targetMat;

    if (spec.hasSym) {
      const symMat = await localMatrix('scin_emb_sym.bin', n);
      qVec = rowOf(symMat, ST.qi);
      targetMat = symMat;
    } else {
      const allMat = await matrix(ds.files.embeddings.all, n);
      const allP = allPhotoIds(ST.cases[ST.qi]);
      if (spec.photoIds.length === allP.length) {
        qVec = rowOf(allMat, ST.qi);
      } else if (spec.photoIds.length === 1) {
        const qMat = await matrix(ds.files.embeddings[`photo${spec.photoIds[0]}`], n);
        qVec = rowOf(qMat, ST.qi);
      } else {
        const qMats = await Promise.all(spec.photoIds.map((id) => matrix(ds.files.embeddings[`photo${id}`], n)));
        qVec = avgVectors(qMats.map((M) => rowOf(M, ST.qi)));
      }
      targetMat = allMat;
    }

    const s = simsTo(targetMat, qVec);
    const order = ordered(s, (i) => i === ST.qi);
    return {order, rankOf: new Map(order.map((i, r) => [i, r + 1])), s};
  });
}

function dermStrip(c, useFull = false) {
  const k = useFull ? 'full' : 'thumb';
  return h('div', {class: 'derm-strip'},
      c.photos.map((p, i) => img(p[k], c.shots[i] || `Photo ${p.index}`)));
}

function caseSubline(c) {
  const bits = [];
  if (c.body.length) bits.push(c.body[0]);
  if (c.symptoms.length) bits.push(c.symptoms.slice(0, 2).join(', ').toLowerCase());
  else if (c.duration) bits.push(c.duration.toLowerCase());
  return bits.length ? bits.join(', ') : `${c.numPhotos} photographs`;
}

function differentialBars(c, sharedSet = null) {
  if (!c.weighted.length) return h('p', {class: 'small muted'}, 'No dataset reference labels recorded.');
  return h('div', {},
      h('div', {class: 'finding-pills'},
          c.weighted.slice(0, 5).map(([name]) => {
            const shared = sharedSet && sharedSet.has(name);
            return h('span', {class: `finding-pill ${shared ? 'is-match' : ''}`}, name);
          })),
      h('p', {class: 'xs subtle', style: 'margin-top:8px'},
          'Reference labels from the public SCIN v1.0.0 dataset (not model predictions).'));
}

function clinicalKvTable(c) {
  const rows = [];
  const add = (k, v) => { if (v) rows.push([k, v]); };
  add('Body site', c.body.join(', '));
  add('Symptoms', c.symptoms.join(', '));
  add('Texture', c.textures.join(', '));
  add('Duration', c.duration);
  const demo = [c.age ? `Age ${c.age}` : '', c.sex].filter(Boolean).join(', ');
  add('Patient', demo);
  const tone = [FST_NAMES[c.fst] || '', c.mst ? `Monk tone ${c.mst}` : ''].filter(Boolean).join(', ');
  add('Skin tone', tone);
  if (!rows.length) return h('p', {class: 'small muted'}, 'No patient-reported clinical details recorded.');
  return h('dl', {class: 'clinical-kv'}, rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
}

function syncUrl() {
  if (!ST.ctx) return;
  const q = ST.cases[ST.qi];
  const allPhotos = sameSet(ST.sel, allPhotoIds(q));
  ST.ctx.update({
    q: String(ST.qi),
    use: allPhotos ? null : ST.sel.join('.'),
  });
}

async function refresh() {
  const q = ST.cases[ST.qi];
  const spec = describeSelection(q, ST.sel);
  const myQi = ST.qi;
  const cur = await rank(spec);
  if (ST.qi !== myQi || describeSelection(ST.cases[ST.qi], ST.sel).key !== spec.key) return;
  ST.cur = cur;
  drawLeft();
  drawStage();
}

function setQuery(idx) {
  closeDetailModal();
  ST.qi = idx;
  ST.sel = allPhotoIds(ST.cases[idx]);
  ST.shown = 10;
  syncUrl();
  refresh();
}

function setQueryMode(mode) {
  const q = ST.cases[ST.qi];
  const next = mode === 'sym' ? ['sym'] : allPhotoIds(q);
  if (sameSet(next, ST.sel)) return;
  ST.sel = next;
  ST.shown = 10;
  syncUrl();
  refresh();
}

function togglePhoto(photoId) {
  const q = ST.cases[ST.qi];
  const next = nextSelection(q, ST.sel, photoId);
  if (sameSet(next, ST.sel)) {
    toast('Keep at least one photo active, or switch to reported presentation.');
    return;
  }
  ST.sel = next;
  ST.shown = 10;
  syncUrl();
  refresh();
}

export function randomCase() {
  setQuery(Math.floor(Math.random() * ST.cases.length));
}

/* ---------------- Modals: Case Picker & Centered Detail Modal ---------------- */

export function openBrowser() {
  let siteFilter = 'All';
  let photoFilter = 'All';
  let needle = '';
  let limit = 36;

  const topSites = ST.allBodySites.slice(0, 6).map(([name]) => name);

  const searchInput = h('input', {
    type: 'search',
    class: 'browser-search',
    placeholder: 'Search by body site, symptoms, texture, or case number',
    'aria-label': 'Filter dermatology cases',
  });
  const siteSelect = h('select', {class: 'select-field', 'aria-label': 'Filter by body site'},
      h('option', {value: 'All'}, 'All body sites'),
      ...ST.allBodySites.map(([name, cnt]) => h('option', {value: name}, `${name} (${cnt})`)));
  const countEl = h('span', {class: 'browser-count'});
  const chipsEl = h('div', {class: 'browser-chips'});
  const grid = h('div', {class: 'wide-atlas'});
  const bodyEl = h('div', {class: 'browser-body'}, grid);

  let close = () => {};
  const choose = (idx) => { close(); setQuery(idx); };

  const drawChips = () => {
    const items = [
      {label: `All (${ST.cases.length.toLocaleString()})`, active: siteFilter === 'All' && photoFilter === 'All', onClick: () => { siteFilter = 'All'; photoFilter = 'All'; siteSelect.value = 'All'; }},
      {label: '3 photos', active: photoFilter === '3', onClick: () => { photoFilter = photoFilter === '3' ? 'All' : '3'; }},
      {label: '2 photos', active: photoFilter === '2', onClick: () => { photoFilter = photoFilter === '2' ? 'All' : '2'; }},
      ...topSites.map((name) => ({
        label: name,
        active: siteFilter === name,
        onClick: () => { siteFilter = siteFilter === name ? 'All' : name; siteSelect.value = siteFilter; },
      })),
    ];
    chipsEl.replaceChildren(...items.map((it) => h('button', {
      class: `browser-chip ${it.active ? 'is-active' : ''}`,
      onclick: () => { it.onClick(); limit = 36; drawChips(); drawList(); },
    }, it.label)));
  };

  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const drawList = () => {
    const q = needle.trim().toLowerCase();
    const caseNumMatch = q.match(/^(?:case\s*#?\s*|#)?(\d+)$/);
    const exactCaseIdx = caseNumMatch ? Number(caseNumMatch[1]) - 1 : -1;
    const tokenRes = !q || caseNumMatch ?
        [] :
        q.split(/[\s,/]+/).filter(Boolean).map((t) => new RegExp(`(?:^|[^a-z0-9])${escapeRe(t)}`));

    const matches = [];
    for (let i = 0; i < ST.cases.length; i++) {
      const c = ST.cases[i];
      if (siteFilter !== 'All' && !(c.body && c.body.includes(siteFilter))) continue;
      if (photoFilter !== 'All' && String(c.numPhotos) !== photoFilter) continue;
      if (caseNumMatch) {
        if (i !== exactCaseIdx) continue;
      } else if (tokenRes.length && !tokenRes.every((re) => re.test(c.searchText))) {
        continue;
      }
      matches.push(i);
    }
    if (siteFilter !== 'All') {
      matches.sort((a, b) => (ST.cases[a].body.length - ST.cases[b].body.length) || (a - b));
    }
    countEl.textContent = `Showing ${Math.min(matches.length, limit).toLocaleString()} of ${matches.length.toLocaleString()} cases`;
    grid.replaceChildren(...matches.slice(0, limit).map((idx) => {
      const c = ST.cases[idx];
      const symBits = [
        ...(c.body || []).slice(0, 2),
        ...(c.symptoms || []).slice(0, 2),
        ...(c.textures || []).slice(0, 1),
        c.duration || '',
      ].filter(Boolean).join(' · ');
      const plate = h('div', {class: 'plate'},
          h('div', {class: 'plate-frame plate-derm'},
              dermStrip(c),
              inspectBtn(() => openLightbox(c.photos.map((p, pi) => ({rel: p.full, label: c.shots[pi] || `Photo ${p.index}`})), 0, caseNumber(idx)), `Inspect ${caseNumber(idx)} full screen`)),
          h('div', {class: 'plate-caption-stack'},
              h('div', {class: 'plate-subrow'},
                  h('span', {class: 'plate-title'}, caseNumber(idx)),
                  h('span', {class: 'spacer'}),
                  h('span', {}, `${c.numPhotos} photograph${c.numPhotos === 1 ? '' : 's'}`)),
              symBits ? h('p', {class: 'picker-snippet'}, symBits) : null));
      clickable(plate, () => choose(idx));
      return plate;
    }));
    const more = matches.length > limit ?
        h('div', {class: 'load-more-row'}, h('button', {class: 'btn-secondary btn-sm', onclick: () => { limit += 40; drawList(); }}, `Show more cases (${(matches.length - limit).toLocaleString()} remaining)`)) :
        null;
    bodyEl.replaceChildren(grid, ...(more ? [more] : []));
  };

  searchInput.addEventListener('input', () => { needle = searchInput.value; limit = 36; drawList(); });
  siteSelect.addEventListener('change', () => { siteFilter = siteSelect.value; limit = 36; drawChips(); drawList(); });

  const box = h('div', {class: 'browser-modal is-wide', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Choose a dermatology case'},
      h('div', {class: 'browser-head'},
          h('div', {},
              h('h2', {}, 'Choose a dermatology case'),
              h('p', {class: 'small muted'}, 'Filter and preview multi-photo SCIN cases by body site, photo count, or reported symptoms.')),
          h('span', {class: 'spacer'}),
          h('button', {class: 'btn-secondary btn-sm', onclick: () => choose(Math.floor(Math.random() * ST.cases.length))}, 'Random case'),
          h('button', {class: 'btn-icon ghost', 'aria-label': 'Close', onclick: () => close()}, icon('close'))),
      h('div', {class: 'browser-filters'},
          h('div', {class: 'browser-filter-row'},
              h('div', {class: 'search-input-wrap'}, icon('search', 'icon-sm'), searchInput),
              siteSelect,
              countEl),
          chipsEl),
      bodyEl);

  close = modal(box);
  drawChips();
  drawList();
  searchInput.focus();
}

export function openMatchModal(pos) {
  let shotIdx = 0;
  let lastPos = pos;

  openDetailModal(pos, ST.cur.order.length, (k, viewMode) => {
    const idx = ST.cur.order[k];
    const c = ST.cases[idx];
    const q = ST.cases[ST.qi];
    const sharedSet = new Set(q.condNames.filter((n) => c.condNames.includes(n)));
    if (k !== lastPos) { lastPos = k; shotIdx = 0; }

    if (viewMode === 'compare') {
      const col = (heading, item, num) => {
        let curShot = 0;
        const vp = new ViewportState();
        const openFull = () => openLightbox(item.photos.map((p, pi) => ({rel: p.full, label: item.shots[pi] || `Photo ${p.index}`})), curShot, num);
        const zp = zoomPane(vp, item.photos[0].full, {alt: num, onClick: openFull});
        const shotBar = item.photos.length > 1 ?
            h('div', {class: 'browser-chips'},
                item.photos.map((p, pi) => h('button', {
                  type: 'button',
                  class: `browser-chip ${pi === 0 ? 'is-active' : ''}`,
                  onclick: () => {
                    curShot = pi;
                    zp.set(p.full);
                    shotBar.querySelectorAll('.browser-chip').forEach((b, bi) => b.classList.toggle('is-active', bi === pi));
                  },
                }, item.shots[pi] || `Photo ${p.index}`))) :
            null;
        return h('div', {class: 'compare-pane'},
            h('div', {class: 'sheet-title-lg'}, `${heading}: ${num}`),
            h('p', {class: 'small muted'}, `${item.numPhotos} photograph${item.numPhotos === 1 ? '' : 's'}`),
            shotBar,
            h('div', {class: 'compare-film'}, zp.el),
            h('div', {class: 'sheet-heading'}, 'Dataset reference labels (SCIN)'),
            differentialBars(item, sharedSet),
            h('div', {class: 'sheet-heading'}, 'Clinical presentation'),
            clinicalKvTable(item));
      };
      return {
        title: caseNumber(idx),
        primaryAction: {label: 'Search with this case', onClick: () => setQuery(idx)},
        body: h('div', {class: 'compare-split'},
            col('Query case', q, caseNumber(ST.qi)),
            col('Selected match', c, caseNumber(idx))),
      };
    }

    const sIdx = Math.min(shotIdx, c.photos.length - 1);
    const vp = new ViewportState();
    const openFull = () => openLightbox(c.photos.map((p, pi) => ({rel: p.full, label: c.shots[pi] || `Photo ${p.index}`})), shotIdx, caseNumber(idx));
    const zp = zoomPane(vp, c.photos[sIdx].full, {alt: caseNumber(idx), onClick: openFull});

    const shotTabs = h('div', {style: 'display:flex;gap:6px;flex-wrap:wrap'},
        c.photos.map((p, pi) => h('button', {
          class: `film-btn ${pi === sIdx ? 'is-active' : ''}`,
          onclick: () => {
            shotIdx = pi;
            zp.set(p.full);
            shotTabs.querySelectorAll('.film-btn').forEach((b, bi) => b.classList.toggle('is-active', bi === pi));
          },
        }, c.shots[pi] || `Photo ${p.index}`)));

    const viewer = h('div', {class: 'detail-viewer'},
        h('div', {class: 'viewer-top-bar'}, shotTabs, h('span', {class: 'film-btn is-static'}, caseNumber(idx))),
        h('div', {class: 'detail-viewer-stage'}, zp.el),
        h('div', {class: 'viewer-bottom-bar'},
            h('span', {class: 'film-btn is-static'}, 'Click image for full screen'),
            h('button', {
              class: 'film-btn',
              onclick: openFull,
            }, '⤢ Full screen')));

    const sheet = h('div', {class: 'detail-sheet'},
        h('div', {class: 'sheet-block'},
            h('div', {class: 'sheet-title-lg'}, caseNumber(idx)),
            h('p', {class: 'small muted'}, `${c.numPhotos} photograph${c.numPhotos === 1 ? '' : 's'}`)),
        h('div', {class: 'sheet-block'},
            h('div', {class: 'sheet-heading'}, 'Dataset reference labels (SCIN)'),
            differentialBars(c, sharedSet)),
        h('div', {class: 'sheet-block'},
            h('div', {class: 'sheet-heading'}, 'Patient-reported presentation'),
            clinicalKvTable(c)),
        h('p', {class: 'xs subtle', style: 'margin-top:auto'},
            'Source: ',
            h('a', {href: 'https://github.com/google-research-datasets/scin', target: '_blank', rel: 'noopener noreferrer'}, 'SCIN v1.0.0'),
            ' (SCIN Data Use License; ',
            h('a', {href: 'https://doi.org/10.1001/jamanetworkopen.2024.46615', target: '_blank', rel: 'noopener noreferrer'}, 'Ward et al., 2024'),
            ').'));

    return {
      title: caseNumber(idx),
      primaryAction: {label: 'Search with this case', onClick: () => setQuery(idx)},
      body: h('div', {class: 'detail-split'}, viewer, sheet),
    };
  });
}

/* ---------------- Draw Workspace ---------------- */

function drawLeft() {
  const q = ST.cases[ST.qi];
  const photoIds = allPhotoIds(q);
  const spec = describeSelection(q, ST.sel);
  const symOn = ST.sel.includes('sym');
  const isAllPhotos = !symOn && sameSet(ST.sel, photoIds);

  const tilesEl = h('div', {class: `photo-tiles count-${q.numPhotos}`, id: 'skin-tiles'},
      q.photos.map((p, i) => {
        const pid = String(p.index);
        const on = !symOn && ST.sel.includes(pid);
        const shot = q.shots[i] || `Photo ${p.index}`;
        const compactShot = shot.replace(/^At a distance$/i, 'Distance').replace(/^At an angle$/i, 'Angled');
        const tile = h('div', {
          class: `photo-tile ${on ? 'is-on' : 'is-off'}`,
          'aria-pressed': String(on),
          'aria-label': `${shot}${on ? ', included in search' : ', excluded'}`,
        },
            img(p.full, shot),
            inspectBtn(() => openLightbox(q.photos.map((ph, pi) => ({rel: ph.full, label: q.shots[pi] || `Photo ${ph.index}`})), i, `${caseNumber(ST.qi)} · ${q.primary}`), `Inspect ${shot} full screen`),
            h('span', {class: 'film-label'}, compactShot));
        clickable(tile, () => togglePhoto(pid));
        return tile;
      }));

  const presBits = [
    q.body.length ? `Site: ${q.body.join(', ')}` : '',
    q.textures.length ? `Texture: ${q.textures.join(', ')}` : '',
    q.symptoms.length ? `Symptoms: ${q.symptoms.join(', ')}` : '',
    q.otherSymptoms.length ? `Systemic: ${q.otherSymptoms.join(', ')}` : '',
    q.duration ? `Duration: ${q.duration}` : '',
  ].filter(Boolean).join('. ');

  const symTile = h('div', {
    class: `cxr-report-tile ${symOn ? 'is-on' : 'is-off'}`,
    id: 'skin-sym-tile',
    'aria-pressed': String(symOn),
    'aria-label': `Reported presentation${symOn ? ', active search input' : ', click to search by presentation'}`,
  },
      h('div', {class: 'cxr-report-tile-head'},
          h('span', {class: 'cxr-report-tile-title'}, 'Reported presentation'),
          h('span', {class: `cxr-toggle-pill ${symOn ? 'is-on' : ''}`}, symOn ? 'Active in search' : 'Search by presentation')),
      h('p', {class: 'report-find-para'}, presBits ? `${presBits}.` : 'No patient-reported symptoms recorded.'));
  clickable(symTile, () => togglePhoto('sym'));

  const modeSwitch = h('div', {class: 'segmented', role: 'group', 'aria-label': 'Query input mode', style: 'display:inline-flex;width:auto'},
      h('button', {
        type: 'button',
        class: !symOn ? 'is-active' : '',
        style: 'padding:5px 12px',
        onclick: () => setQueryMode('img'),
      }, 'Photos'),
      h('button', {
        type: 'button',
        class: symOn ? 'is-active' : '',
        style: 'padding:5px 12px',
        onclick: () => setQueryMode('sym'),
      }, 'Presentation'));

  const demoBits = [
    q.age ? `Age ${q.age}` : '',
    q.sex || '',
    q.fst ? (FST_NAMES[q.fst] || q.fst) : '',
    q.mst ? `Monk Skin Tone ${q.mst}` : '',
  ].filter(Boolean);

  ST.dom.left.replaceChildren(
      h('div', {class: 'query-top-bar'},
          h('div', {class: 'query-top-meta'},
              h('span', {class: 'report-id-badge'}, caseNumber(ST.qi)),
              h('span', {class: 'xs subtle'}, `${q.numPhotos}-photo skin case`),
              modeSwitch),
          h('div', {class: 'query-actions'},
              h('button', {class: 'btn-primary', id: 'skin-browse-btn', onclick: openBrowser}, 'Select query case'),
              h('button', {class: 'btn-secondary', onclick: randomCase}, 'Random query case'))),
      h('div', {class: 'query-top-body'},
          h('div', {class: 'query-media-col'},
              tilesEl,
              h('div', {class: 'subset-bar'},
                  h('span', {}, spec.shortActive),
                  isAllPhotos ?
                      h('span', {class: 'subtle'}, 'Click photos to toggle, or switch to presentation') :
                      h('button', {class: 'btn-link', onclick: () => setQueryMode('img')}, q.numPhotos === 1 ? 'Use photo' : `Use all ${q.numPhotos} photos`))),
          h('div', {class: 'query-info-col'},
              symTile,
              demoBits.length ? h('div', {class: 'clinical-context-card'},
                  h('div', {class: 'context-section'},
                      h('div', {class: 'context-label'}, 'Patient metadata'),
                      h('p', {class: 'context-detail'}, demoBits.join(' · ')))) : null)));
}

function drawStage() {
  const q = ST.cases[ST.qi];
  const spec = describeSelection(q, ST.sel);

  const grid = h('div', {class: 'wide-atlas', id: 'skin-results'},
      ST.cur.order.slice(0, ST.shown).map((idx, pos) => {
        const c = ST.cases[idx];
        const plate = h('div', {class: 'plate'},
            h('div', {class: 'plate-frame plate-derm'},
                dermStrip(c, true),
                inspectBtn(() => openLightbox(c.photos.map((p, pi) => ({rel: p.full, label: c.shots[pi] || `Photo ${p.index}`})), 0, caseNumber(idx)), `Inspect ${caseNumber(idx)} full screen`)),
            h('div', {class: 'plate-caption-stack'},
                h('div', {class: 'plate-subrow'},
                    h('span', {class: 'plate-title'}, caseNumber(idx)),
                    h('span', {class: 'spacer'}),
                    h('span', {}, `${c.numPhotos} photograph${c.numPhotos === 1 ? '' : 's'}`))));
        clickable(plate, () => openMatchModal(pos));
        return plate;
      }));

  const more = ST.cur.order.length > ST.shown ?
      h('div', {class: 'load-more-row'},
          h('button', {class: 'btn-secondary', onclick: () => { ST.shown += 10; drawStage(); }},
              `Show more (${ST.cur.order.length - ST.shown} remaining)`)) :
      null;

  ST.dom.stage.replaceChildren(
      h('div', {class: 'results-header'},
          h('div', {},
              h('h1', {class: 'results-title'}, `Skin presentations most similar to ${caseNumber(ST.qi)}`),
              h('p', {class: 'results-sub'}, `Ranked across ${(ST.cases.length - 1).toLocaleString()} multi-photo SCIN cases using ${spec.label}. Select any case to inspect its dataset reference labels and clinical record.`))),
      grid,
      more);
}

export async function mount(host, params, ctx) {
  await load();
  closeDetailModal();
  ST.host = host;
  ST.ctx = ctx;

  const qi = Number(params.q);
  if (params.q != null && ST.cases[qi]) {
    ST.qi = qi;
  }
  const q = ST.cases[ST.qi];
  const photoIds = allPhotoIds(q);
  if (params.use) {
    const parts = params.use.split('.');
    if (parts.length === 1 && parts[0] === 'sym') {
      ST.sel = ['sym'];
    } else {
      const parsed = photoIds.filter((v) => parts.includes(v));
      ST.sel = parsed.length ? parsed : photoIds;
    }
  } else {
    ST.sel = photoIds;
  }
  ST.shown = 10;

  const left = h('aside', {class: 'query-sheet', id: 'skin-left'});
  const stage = h('section', {class: 'results-stage', id: 'skin-stage'});
  ST.dom = {left, stage};

  host.replaceChildren(h('div', {class: 'atlas-layout'}, left, stage));
  syncUrl();
  await refresh();
}

export const debug = {state: () => ST, setQuery, togglePhoto, openMatchModal, openBrowser};
