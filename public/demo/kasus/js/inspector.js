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
 * Centered Inspection Modal: opens on click for any study, report, mammogram,
 * or dermatology case. Defaults to single-item details with a clean toggle to
 * compare side by side with the active query.
 */

import {h} from './dom.js';
import {icon} from './icons.js';
import {modal} from './ui.js';

let closeCurrent = null;
export function closeDetailModal() { if (closeCurrent) closeCurrent(); }

/**
 * @param {number} start
 * @param {number} count
 * @param {function(number, 'detail'|'compare'): {
 *   title: string,
 *   canCompare?: boolean,
 *   primaryAction?: {label: string, onClick: function(): void},
 *   body: !HTMLElement
 * }} render
 */
export function openDetailModal(start, count, render) {
  closeDetailModal();
  let i = start;
  let mode = 'detail';
  const box = h('div', {class: 'detail-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Case details'});

  const go = (delta) => {
    const next = i + delta;
    if (next >= 0 && next < count) { i = next; draw(); }
  };

  const draw = () => {
    const v = render(i, mode);
    const canCompare = v.canCompare !== false;
    if (!canCompare && mode === 'compare') mode = 'detail';

    const viewSwitch = canCompare ? h('div', {class: 'segmented', style: 'display:inline-flex;width:auto'},
        h('button', {
          class: mode === 'detail' ? 'is-active' : '',
          style: 'padding:7px 14px',
          onclick: () => { if (mode !== 'detail') { mode = 'detail'; draw(); } },
        }, 'Selected match'),
        h('button', {
          class: mode === 'compare' ? 'is-active' : '',
          style: 'padding:7px 14px',
          onclick: () => { if (mode !== 'compare') { mode = 'compare'; draw(); } },
        }, 'Compare with query')) : null;

    box.replaceChildren(
        h('div', {class: 'detail-head'},
            h('button', {class: 'btn-icon', 'aria-label': 'Previous match', disabled: i === 0, onclick: () => go(-1)}, icon('arrowLeft', 'icon-sm')),
            h('button', {class: 'btn-icon', 'aria-label': 'Next match', disabled: i >= count - 1, onclick: () => go(1)}, icon('arrowRight', 'icon-sm')),
            h('span', {class: 'detail-head-title'}, v.title),
            viewSwitch,
            h('span', {class: 'spacer'}),
            v.primaryAction ? h('button', {
              class: 'btn-primary btn-sm',
              onclick: () => { closeDetailModal(); v.primaryAction.onClick(); },
            }, v.primaryAction.label) : null,
            h('button', {class: 'btn-icon ghost', 'aria-label': 'Close', onclick: () => closeDetailModal()}, icon('close'))),
        v.body);
  };

  closeCurrent = modal(box, {
    onKey: (ev) => {
      if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
      if (ev.key === 'ArrowRight') go(1);
      if (ev.key === 'ArrowLeft') go(-1);
    },
    onClose: () => { closeCurrent = null; },
  });
  draw();
}
