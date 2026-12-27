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
 * Medical-imaging viewport primitives: zoom/pan stage with clean film controls.
 */

import {h} from './dom.js';
import {blobUrl, cachedBlobUrl} from './data.js';
import {modal} from './ui.js';
import {icon} from './icons.js';

export class ViewportState {
  constructor() {
    this.s = 1;
    this.x = 0;
    this.y = 0;
    this.subs = new Set();
  }
  emit() { for (const f of this.subs) f(); }
  resetZoom() { this.s = 1; this.x = 0; this.y = 0; this.emit(); }
  zoomAt(factor, px, py, w, h2) {
    const s = Math.max(1, Math.min(6, this.s * factor));
    this.x = px - (px - this.x) * (s / this.s);
    this.y = py - (py - this.y) * (s / this.s);
    this.s = s;
    this.clamp(w, h2);
    this.emit();
  }
  pan(dx, dy, w, h2) { this.x += dx; this.y += dy; this.clamp(w, h2); this.emit(); }
  clamp(w, h2) {
    if (this.s <= 1.001) { this.s = 1; this.x = 0; this.y = 0; return; }
    this.x = Math.min(0, Math.max(w - w * this.s, this.x));
    this.y = Math.min(0, Math.max(h2 - h2 * this.s, this.y));
  }
}

export function zoomPane(vp, rel, opts = {}) {
  const image = h('img', {alt: opts.alt || '', draggable: 'false'});
  if (opts.objectPosition) image.style.objectPosition = opts.objectPosition;
  const el = h('div', {class: 'zp', title: opts.onClick ? 'Click to view full screen' : ''}, image);
  let reqId = 0;
  const set = (r) => {
    if (!r) return;
    const myReq = ++reqId;
    const cached = cachedBlobUrl(r);
    if (cached) {
      image.classList.remove('img-loading');
      image.src = cached;
      return;
    }
    image.classList.add('img-loading');
    blobUrl(r).then((u) => {
      if (myReq !== reqId) return;
      const done = () => {
        if (myReq === reqId) image.classList.remove('img-loading');
      };
      image.addEventListener('load', done, {once: true});
      image.addEventListener('error', done, {once: true});
      image.src = u;
    }, () => {
      if (myReq === reqId) image.classList.remove('img-loading');
    });
  };
  if (opts.onClick) {
    el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      opts.onClick();
    });
    if (rel) set(rel);
    return {el, image, set};
  }
  const apply = () => {
    image.style.transform = `translate(${vp.x}px,${vp.y}px) scale(${vp.s})`;
    el.classList.toggle('is-zoomed', vp.s > 1);
  };
  vp.subs.add(apply);
  const size = () => el.getBoundingClientRect();
  el.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    const r = size();
    vp.zoomAt(ev.deltaY < 0 ? 1.18 : 1 / 1.18, ev.clientX - r.left, ev.clientY - r.top, r.width, r.height);
  }, {passive: false});
  el.addEventListener('dblclick', (ev) => {
    const r = size();
    if (vp.s > 1) vp.resetZoom();
    else vp.zoomAt(2.2, ev.clientX - r.left, ev.clientY - r.top, r.width, r.height);
  });
  let drag = null;
  el.addEventListener('pointerdown', (ev) => {
    if (vp.s > 1) { drag = {x: ev.clientX, y: ev.clientY}; el.setPointerCapture(ev.pointerId); }
  });
  el.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    const r = size();
    vp.pan(ev.clientX - drag.x, ev.clientY - drag.y, r.width, r.height);
    drag = {x: ev.clientX, y: ev.clientY};
  });
  const end = () => { drag = null; };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  if (rel) set(rel);
  apply();
  return {el, image, set};
}

/** Small corner button that opens the full-screen lightbox without triggering parent click handlers. */
export function inspectBtn(onInspect, label = 'Inspect full screen') {
  return h('button', {
    type: 'button',
    class: 'tile-inspect-btn',
    title: label,
    'aria-label': label,
    onclick: (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      onInspect();
    },
  }, '⤢');
}

/**
 * Full-viewport medical-image lightbox (~95vw x 92vh) with scroll/button zoom,
 * drag-to-pan, and multi-view switching.
 * @param {!Array<{rel: string, label: string}>} items
 * @param {number=} startIndex
 * @param {string=} title
 */
export function openLightbox(items, startIndex = 0, title = '') {
  if (!items || !items.length) return;
  let slot = Math.max(0, Math.min(startIndex, items.length - 1));
  const vp = new ViewportState();
  const zp = zoomPane(vp, items[slot].rel, {alt: `${title} ${items[slot].label}`.trim()});

  const viewTabs = items.length > 1 ?
      h('div', {class: 'lightbox-views'},
          items.map((it, i) => h('button', {
            type: 'button',
            class: `film-btn ${i === slot ? 'is-active' : ''}`,
            onclick: () => selectSlot(i),
          }, it.label))) :
      h('span', {class: 'film-btn is-static'}, items[0].label);

  const selectSlot = (i) => {
    slot = (i + items.length) % items.length;
    vp.resetZoom();
    zp.set(items[slot].rel);
    if (items.length > 1) {
      viewTabs.querySelectorAll('.film-btn').forEach((b, bi) => b.classList.toggle('is-active', bi === slot));
    }
  };

  const zoomCenter = (factor) => {
    const r = zp.el.getBoundingClientRect();
    vp.zoomAt(factor, r.width / 2, r.height / 2, r.width, r.height);
  };

  const zoomReadout = h('button', {
    type: 'button',
    class: 'film-btn',
    onclick: () => vp.resetZoom(),
  }, '1.0x');
  vp.subs.add(() => { zoomReadout.textContent = `${vp.s.toFixed(1)}x`; });

  let close = () => {};
  const onKey = (ev) => {
    if (items.length > 1 && ev.key === 'ArrowRight') { ev.preventDefault(); selectSlot(slot + 1); }
    else if (items.length > 1 && ev.key === 'ArrowLeft') { ev.preventDefault(); selectSlot(slot - 1); }
    else if (ev.key === '+' || ev.key === '=') { ev.preventDefault(); zoomCenter(1.35); }
    else if (ev.key === '-') { ev.preventDefault(); zoomCenter(1 / 1.35); }
    else if (ev.key === '0') { ev.preventDefault(); vp.resetZoom(); }
  };

  const box = h('div', {
    class: 'lightbox-modal',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': title ? `Inspect ${title}` : 'Inspect image',
  },
      h('div', {class: 'lightbox-head'},
          h('div', {class: 'lightbox-head-left'},
              title ? h('span', {class: 'lightbox-title'}, title) : null,
              viewTabs),
          h('button', {
            type: 'button',
            class: 'film-btn',
            'aria-label': 'Close full-screen viewer',
            onclick: () => close(),
          }, icon('close', 'icon-sm'), ' Close')),
      h('div', {class: 'lightbox-stage'}, zp.el),
      h('div', {class: 'lightbox-foot'},
          h('div', {class: 'lightbox-controls'},
              h('button', {type: 'button', class: 'film-btn', onclick: () => zoomCenter(1 / 1.35)}, 'Zoom −'),
              zoomReadout,
              h('button', {type: 'button', class: 'film-btn', onclick: () => zoomCenter(1.35)}, 'Zoom +'),
              h('button', {type: 'button', class: 'film-btn', onclick: () => vp.resetZoom()}, 'Reset')),
          h('span', {class: 'lightbox-hint'},
              items.length > 1 ? 'Scroll to zoom · Drag to pan · ←/→ switch views · Esc to close' : 'Scroll to zoom · Drag to pan · Esc to close')));

  close = modal(box, {onKey, dark: true});
}
