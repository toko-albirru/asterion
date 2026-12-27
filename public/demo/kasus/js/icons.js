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

/** Crisp inline SVG icons (20x20 viewBox, stroke-based Material proportions). */

const PATHS = {
  search: '<circle cx="9" cy="9" r="5.5"/><path d="M13.2 13.2L17 17"/>',
  browse: '<rect x="2.5" y="3" width="6" height="6" rx="1.2"/><rect x="11.5" y="3" width="6" height="6" rx="1.2"/><rect x="2.5" y="11" width="6" height="6" rx="1.2"/><rect x="11.5" y="11" width="6" height="6" rx="1.2"/>',
  shuffle: '<path d="M14.5 3.5l2.5 2.5-2.5 2.5M14.5 11.5l2.5 2.5-2.5 2.5"/><path d="M3 6h3.2c1.2 0 2 .6 2.8 2l1.8 3.2c.8 1.4 1.6 2.8 3.2 2.8H17M3 14h3.2c.9 0 1.6-.4 2.2-1.2M11.6 7.4c.7-.9 1.4-1.4 2.4-1.4H17"/>',
  query: '<path d="M15 5H6.5A3.5 3.5 0 003 8.5v0A3.5 3.5 0 006.5 12H16"/><path d="M12.5 8.5L16 12l-3.5 3.5"/>',
  arrowUpRight: '<path d="M6 14L14 6M8 6h6v6"/>',
  arrowLeft: '<path d="M12.5 4.5L7 10l5.5 5.5"/>',
  arrowRight: '<path d="M7.5 4.5L13 10l-5.5 5.5"/>',
  close: '<path d="M5 5l10 10M15 5L5 15"/>',
  check: '<path d="M4.5 10.5l3.5 3.5 7.5-8"/>',
  zoomIn: '<circle cx="9" cy="9" r="5.5"/><path d="M13.2 13.2L17 17M9 6.5v5M6.5 9h5"/>',
  zoomOut: '<circle cx="9" cy="9" r="5.5"/><path d="M13.2 13.2L17 17M6.5 9h5"/>',
  fullscreen: '<path d="M3.5 7.5V3.5h4M12.5 3.5h4v4M16.5 12.5v4h-4M7.5 16.5h-4v-4"/>',
  invert: '<circle cx="10" cy="10" r="6.5"/><path d="M10 3.5v13a6.5 6.5 0 000-13z" fill="currentColor" stroke="none"/>',
  reset: '<path d="M4.5 9.5a5.5 5.5 0 101.4-3.7L4.5 7.2"/><path d="M4.5 3.8v3.5H8"/>',
  compare: '<rect x="2.5" y="4" width="6" height="12" rx="1.2"/><rect x="11.5" y="4" width="6" height="12" rx="1.2"/>',
  inspect: '<rect x="3" y="3.5" width="14" height="13" rx="1.8"/><path d="M11 3.5v13M13.5 7.5h1.5M13.5 10.5h1.5"/>',
  link: '<path d="M8.5 11.5l3-3M7 13l-1.2 1.2a2.8 2.8 0 01-4-4L3 9M13 7l1.2-1.2a2.8 2.8 0 014 4L17 11"/>',
  info: '<circle cx="10" cy="10" r="7"/><path d="M10 9v4.5M10 6.5h.01"/>',
  grid: '<rect x="3" y="3" width="5.5" height="5.5" rx="1"/><rect x="11.5" y="3" width="5.5" height="5.5" rx="1"/><rect x="3" y="11.5" width="5.5" height="5.5" rx="1"/><rect x="11.5" y="11.5" width="5.5" height="5.5" rx="1"/>',
  list: '<path d="M3.5 5.5h13M3.5 10h13M3.5 14.5h13"/>',
  image: '<rect x="3" y="4" width="14" height="12" rx="1.8"/><circle cx="7.5" cy="8" r="1.2" fill="currentColor" stroke="none"/><path d="M3.5 14l4-3.8 2.8 2.6 2.2-2 4 3.2"/>',
  doc: '<path d="M5.5 3h6.5L15.5 6.5V17h-10V3z"/><path d="M11.5 3v4h4M7.8 10h4.4M7.8 13h4.4"/>',
  chevronDown: '<path d="M5.5 7.5L10 12l4.5-4.5"/>',
  spark: '<path d="M10 2.8l1.6 4.6 4.6 1.6-4.6 1.6-1.6 4.6-1.6-4.6-4.6-1.6 4.6-1.6L10 2.8z"/>',
  sliders: '<path d="M3.5 6h13M3.5 14h13"/><circle cx="7.5" cy="6" r="1.8" fill="currentColor"/><circle cx="12.5" cy="14" r="1.8" fill="currentColor"/>',
  shield: '<path d="M10 3l6 2.2v4.6c0 3.7-2.6 6.2-6 7.4-3.4-1.2-6-3.7-6-7.4V5.2L10 3z"/>',
};

/**
 * Returns an inline SVG icon element.
 * @param {string} name
 * @param {string=} cls Additional class names (e.g. 'icon-sm').
 * @return {!SVGSVGElement}
 */
export function icon(name, cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 20 20');
  s.setAttribute('fill', 'none');
  s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '1.7');
  s.setAttribute('stroke-linecap', 'round');
  s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', cls ? `icon ${cls}` : 'icon');
  s.innerHTML = PATHS[name] || '';
  return s;
}
