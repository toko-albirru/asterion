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
 * App shell (v7): quiet topbar with modality tabs and contextual About button.
 * Automatically surfaces the modality-specific About guide the first time a
 * user enters Chest X-ray, Mammography, or Dermatology in a session.
 */

import {h} from './dom.js';
import {loadManifest} from './data.js';
import {closeAllModals, modalOpen} from './ui.js';
import * as cxr from './cxr.js';
import * as mammo from './mammo.js';
import * as skin from './skin.js';
import {openAbout} from './about.js';

const TABS = [
  {id: 'cxr', label: 'Chest X-ray'},
  {id: 'mammo', label: 'Mammography'},
  {id: 'skin', label: 'Dermatology'},
];

let tab = 'cxr';
let renderToken = 0;
let prefetched = false;
const seenAboutTabs = new Set();

function schedulePrefetch(currentTab) {
  if (prefetched) return;
  prefetched = true;
  const run = () => {
    if (currentTab !== 'cxr') cxr.prefetch();
    if (currentTab !== 'mammo') mammo.prefetch();
    if (currentTab !== 'skin') skin.prefetch();
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, {timeout: 1500});
  else setTimeout(run, 500);
}

function parseHash() {
  const [raw, qs] = location.hash.slice(1).split('?');
  const t = raw === 'rad' ? 'cxr' : raw;
  return {
    tab: TABS.some((x) => x.id === t) ? t : 'cxr',
    params: Object.fromEntries(new URLSearchParams(qs || '')),
  };
}

function makeContext(forTab) {
  return {
    update(params) {
      if (tab !== forTab) return;
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) {
        if (v != null && v !== '') qs.set(k, v);
      }
      const s = qs.toString();
      const nextHash = `#${forTab}${s ? `?${s}` : ''}`;
      if (location.hash !== nextHash) {
        history.replaceState(null, '', `${location.pathname}${location.search}${nextHash}`);
      }
    },
  };
}

function openAboutFor(forTab) {
  openAbout(forTab, (chosen) => {
    seenAboutTabs.add(chosen);
    if (chosen !== tab) {
      history.replaceState(null, '', `#${chosen}`);
      show(chosen, {});
    }
  });
}

function renderTopbar() {
  return h('header', {class: 'topbar'},
      h('span', {class: 'brand-title'}, 'Similar Case Search'),
      h('nav', {class: 'mode-tabs', 'aria-label': 'Modality'},
          TABS.map((t) => h('button', {
            class: `mode-tab ${t.id === tab ? 'is-active' : ''}`,
            'aria-current': t.id === tab ? 'page' : null,
            onclick: () => {
              if (t.id !== tab) {
                history.pushState(null, '', `${location.pathname}${location.search}#${t.id}`);
                show(t.id, {});
              }
            },
          }, t.label))),
      h('div', {class: 'topbar-right'},
          h('span', {class: 'topbar-note'}, 'Illustrative demo · Not a finished product'),
          h('button', {
            class: 'btn-secondary btn-sm',
            id: 'btn-about',
            onclick: () => openAboutFor(tab),
          }, 'About this demo')));
}

const extLink = (href, label) => h('a', {href, target: '_blank', rel: 'noopener noreferrer'}, label);

function renderFooter(forTab) {
  let sourceNodes;
  if (forTab === 'cxr') {
    sourceNodes = [
      'Data: NIH ChestX-ray14 (NIH Clinical Center, U.S. public domain; Wang et al., CVPR 2017; adjudicated labels: Majkowska et al., Radiology 2020).',
    ];
  } else if (forTab === 'mammo') {
    sourceNodes = [
      'Data: CDD-CESM (Khaled et al., ',
      extLink('https://doi.org/10.7937/29kw-ae92', 'TCIA 10.7937/29kw-ae92'),
      ', ',
      extLink('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0'),
      '; Scientific Data 2022). Images resized/transcoded for web display.',
    ];
  } else {
    sourceNodes = [
      'Data: ',
      extLink('https://github.com/google-research-datasets/scin', 'SCIN v1.0.0'),
      ' (Google Research & Stanford Medicine, SCIN Data Use License; Ward et al., JAMA Network Open 2024).',
    ];
  }
  return h('footer', {class: 'app-footer'},
      h('div', {class: 'app-footer-inner'},
          h('div', {class: 'app-footer-copy'},
              h('p', {class: 'app-footer-source'}, ...sourceNodes)),
          h('button', {
            type: 'button',
            class: 'footer-link-btn',
            onclick: () => openAboutFor(forTab),
          }, 'Disclaimers & attributions')));
}

async function show(nextTab, params) {
  const mine = ++renderToken;
  tab = nextTab;
  window.__ready = false;
  closeAllModals();

  const main = h('main', {class: 'app-main', id: 'page'},
      h('div', {class: 'loading-state'}, h('div', {class: 'spinner'}), 'Loading archive'));
  const shell = h('div', {class: 'app-shell'}, renderTopbar(), main, renderFooter(tab));
  document.getElementById('app').replaceChildren(shell);
  document.title = `${TABS.find((t) => t.id === tab).label} | Similar Case Search`;

  try {
    await loadManifest();
    if (mine !== renderToken) return;
    const skipAutoAbout = params.noabout === '1' || new URLSearchParams(location.search).get('noabout') === '1';
    if (tab === 'cxr') await cxr.mount(main, params, makeContext('cxr'));
    else if (tab === 'mammo') await mammo.mount(main, params, makeContext('mammo'));
    else await skin.mount(main, params, makeContext('skin'));

    if (mine !== renderToken) return;
    if (!skipAutoAbout && !seenAboutTabs.has(tab)) {
      seenAboutTabs.add(tab);
      openAboutFor(tab);
    }
  } catch (err) {
    console.error(err);
    if (mine === renderToken) {
      main.replaceChildren(h('div', {class: 'loading-state'}, `Unable to load archive: ${err.message}`));
    }
  }
  if (mine === renderToken) {
    window.__ready = true;
    schedulePrefetch(tab);
  }
}

addEventListener('popstate', () => { const p = parseHash(); show(p.tab, p.params); });
addEventListener('hashchange', () => { const p = parseHash(); if (p.tab !== tab) show(p.tab, p.params); });

document.addEventListener('keydown', (ev) => {
  if (modalOpen() || (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName))) return;
  if (ev.key === 'r' && !ev.metaKey && !ev.ctrlKey) {
    if (tab === 'mammo') mammo.randomExam();
    else if (tab === 'skin') skin.randomCase();
    else if (tab === 'cxr') cxr.randomQuery();
  }
});

window.__proto = {show, cxr: cxr.debug, mammo: mammo.debug, skin: skin.debug, openAbout, seenAboutTabs};
const initial = parseHash();
show(initial.tab, initial.params);
