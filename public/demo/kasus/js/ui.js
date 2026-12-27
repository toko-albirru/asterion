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

/** Shared UI primitives: modal stack, FLIP list motion, tooltips, toasts, tour. */

import {h} from './dom.js';

/* ---------- Modal stack with focus trap & Esc ---------- */
const stack = [];

/**
 * Displays `node` inside a modal scrim. Returns a close() function.
 * @param {!HTMLElement} node
 * @param {{onKey?: function(!KeyboardEvent): void, onClose?: function(): void, dark?: boolean}=} opts
 */
export function modal(node, opts = {}) {
  const scrim = h('div', {class: `modal-scrim ${opts.dark ? 'is-dark' : ''}`});
  scrim.append(node);
  const before = document.activeElement;
  const entry = {scrim, node, onKey: opts.onKey, close};
  function close() {
    const i = stack.indexOf(entry);
    if (i < 0) return;
    stack.splice(i, 1);
    scrim.remove();
    if (!stack.length) document.body.classList.remove('modal-locked');
    if (opts.onClose) opts.onClose();
    if (before && before.focus && document.contains(before)) before.focus();
  }
  scrim.addEventListener('mousedown', (ev) => { if (ev.target === scrim) close(); });
  stack.push(entry);
  document.body.append(scrim);
  document.body.classList.add('modal-locked');
  node.tabIndex = -1;
  node.focus();
  return close;
}

export function closeAllModals() { while (stack.length) stack[stack.length - 1].close(); }
export const modalOpen = () => stack.length > 0;

document.addEventListener('keydown', (ev) => {
  const top = stack[stack.length - 1];
  if (!top) return;
  if (ev.key === 'Escape') { ev.preventDefault(); top.close(); return; }
  if (ev.key === 'Tab') {
    const focusables = [...top.node.querySelectorAll('button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])')]
        .filter((e) => !e.disabled && e.offsetParent);
    if (focusables.length) {
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (ev.shiftKey && (document.activeElement === first || document.activeElement === top.node)) {
        ev.preventDefault(); last.focus();
      } else if (!ev.shiftKey && document.activeElement === last) {
        ev.preventDefault(); first.focus();
      }
    }
    return;
  }
  if (top.onKey) top.onKey(ev);
});

/* ---------- FLIP list animation ---------- */
export function flip(container, nodes, {enter = true} = {}) {
  const before = new Map();
  for (const el of container.children) {
    if (el.dataset.key) before.set(el.dataset.key, el.getBoundingClientRect());
  }
  container.replaceChildren(...nodes);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  nodes.forEach((el, i) => {
    const old = before.get(el.dataset.key);
    if (old) {
      const now = el.getBoundingClientRect();
      const dx = old.left - now.left, dy = old.top - now.top;
      if (dx || dy) {
        el.animate([{transform: `translate(${dx}px,${dy}px)`}, {transform: 'none'}], {duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)'});
      }
    } else if (before.size) {
      el.animate([{opacity: 0, transform: 'translateX(18px)'}, {opacity: 1, transform: 'none'}],
          {duration: 320, delay: Math.min(i, 10) * 18, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards'});
    } else if (enter) {
      el.animate([{opacity: 0, transform: 'translateY(8px)'}, {opacity: 1, transform: 'none'}],
          {duration: 260, delay: Math.min(i, 12) * 18, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards'});
    }
  });
}

/* ---------- Tooltips (`data-tip`) ---------- */
const tipEl = h('div', {class: 'tooltip-box', role: 'tooltip'});
let tipFor = null;
function showTip(target) {
  if (!target.dataset.tip) return;
  tipFor = target;
  tipEl.textContent = target.dataset.tip;
  document.body.append(tipEl);
  const r = target.getBoundingClientRect();
  const t = tipEl.getBoundingClientRect();
  let top = r.top - t.height - 8;
  if (top < 8) top = r.bottom + 8;
  const left = Math.max(8, Math.min(r.left + r.width / 2 - t.width / 2, innerWidth - t.width - 8));
  Object.assign(tipEl.style, {top: `${top}px`, left: `${left}px`});
}
function hideTip() { tipFor = null; tipEl.remove(); }
document.addEventListener('mouseover', (ev) => {
  const t = ev.target.closest && ev.target.closest('[data-tip]');
  if (t && t !== tipFor) showTip(t); else if (!t && tipFor) hideTip();
});
document.addEventListener('focusin', (ev) => {
  const t = ev.target.closest && ev.target.closest('[data-tip]');
  if (t) showTip(t);
});
document.addEventListener('focusout', hideTip);
document.addEventListener('scroll', hideTip, true);

export const glossary = (text, tip) => h('span', {class: 'glossary-term', 'data-tip': tip, tabindex: '0'}, text);

/* ---------- Toast ---------- */
let toastTimer = 0;
export function toast(text) {
  clearTimeout(toastTimer);
  document.querySelector('.toast-msg')?.remove();
  const el = h('div', {class: 'toast-msg', role: 'status'}, text);
  document.body.append(el);
  toastTimer = setTimeout(() => el.remove(), 2600);
}

/* ---------- Guided tour ---------- */
let endTour = null;
export function tour(steps) {
  if (endTour) endTour();
  const live = steps.filter((s) => document.querySelector(s.sel));
  if (!live.length) return;
  let i = 0;
  const ring = h('div', {class: 'tour-ring'});
  const card = h('div', {class: 'tour-card', role: 'dialog', 'aria-label': 'Guided tour'});
  document.body.append(ring, card);
  const place = () => {
    const el = document.querySelector(live[i].sel);
    if (!el) return;
    const r = el.getBoundingClientRect();
    Object.assign(ring.style, {top: `${r.top - 5}px`, left: `${r.left - 5}px`, width: `${r.width + 10}px`, height: `${r.height + 10}px`});
    const c = card.getBoundingClientRect();
    let top = r.bottom + 14;
    let left = r.left;
    if (top + c.height > innerHeight - 12) top = r.top - c.height - 14;
    if (top < 12) {
      top = Math.max(12, Math.min(r.top, innerHeight - c.height - 12));
      left = r.right + 14;
      if (left + c.width > innerWidth - 12) left = r.left - c.width - 14;
    }
    left = Math.max(12, Math.min(left, innerWidth - c.width - 12));
    Object.assign(card.style, {top: `${top}px`, left: `${left}px`});
  };
  const draw = () => {
    const s = live[i];
    card.replaceChildren(
        h('div', {class: 'tour-step'}, `Step ${i + 1} of ${live.length}`),
        h('h3', {}, s.title),
        h('p', {}, s.text),
        h('div', {class: 'tour-actions'},
            h('button', {class: 'btn-link', onclick: stop}, 'Skip'),
            h('span', {class: 'spacer'}),
            i ? h('button', {class: 'btn-secondary btn-sm', onclick: () => go(-1)}, 'Back') : null,
            h('button', {class: 'btn-primary btn-sm', onclick: () => (i === live.length - 1 ? stop() : go(1))}, i === live.length - 1 ? 'Done' : 'Next')));
    const el = document.querySelector(live[i].sel);
    el.scrollIntoView({block: 'center', behavior: 'instant'});
    place();
    requestAnimationFrame(place);
  };
  const go = (d) => { i = Math.max(0, Math.min(live.length - 1, i + d)); draw(); };
  const onKey = (ev) => {
    if (ev.key === 'Escape') stop();
    if (ev.key === 'ArrowRight' || ev.key === 'Enter') { ev.preventDefault(); i === live.length - 1 ? stop() : go(1); }
    if (ev.key === 'ArrowLeft') go(-1);
  };
  function stop() {
    ring.remove(); card.remove();
    document.removeEventListener('keydown', onKey, true);
    removeEventListener('resize', place);
    removeEventListener('scroll', place, true);
    endTour = null;
  }
  document.addEventListener('keydown', onKey, true);
  addEventListener('resize', place);
  addEventListener('scroll', place, true);
  endTour = stop;
  draw();
}
export const stopTour = () => { if (endTour) endTour(); };
