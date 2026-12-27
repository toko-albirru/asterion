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
 * Data loader for the real archive bundle and SCIN clinical details.
 *
 * Resolves the app data root explicitly in JS (never via <base href>) so
 * history.replaceState and location.href stay cleanly on the page's own URL.
 */

import {h} from './dom.js';

const PAGE_DIR = new URL('./', location.href).href;
const DEFAULT_APP_BASE = PAGE_DIR;

function resolveAppBase() {
  const appParam = new URLSearchParams(location.search).get('app');
  if (!appParam || appParam.startsWith('//')) return DEFAULT_APP_BASE;
  try {
    const resolved = new URL(appParam, PAGE_DIR);
    if (resolved.origin !== location.origin) return DEFAULT_APP_BASE;
    return resolved.href;
  } catch {
    return DEFAULT_APP_BASE;
  }
}

/** Base URL where `data/` and `src/embed/` live. */
export const APP_BASE = resolveAppBase();

/** Base URL for the prototype's own assets (`scin_details.json`, etc.). */
export const LOCAL_BASE = PAGE_DIR;

const DATA_BASE = new URL('data/', APP_BASE).href;
const memo = new Map();

export const once = (k, f) => {
  if (!memo.has(k)) memo.set(k, f());
  return memo.get(k);
};

export const J = (rel) => once('j:' + rel, async () => {
  const res = await fetch(new URL(rel, DATA_BASE).href);
  if (!res.ok) throw new Error(`${rel}: HTTP ${res.status}`);
  return res.json();
});

export const localJson = (rel) => once('lj:' + rel, async () => {
  const res = await fetch(new URL(rel, LOCAL_BASE).href);
  if (!res.ok) throw new Error(`${rel}: HTTP ${res.status}`);
  return res.json();
});

export const state = {manifest: null};

export async function loadManifest() {
  state.manifest = state.manifest || await J('manifest.json');
  return state.manifest;
}

function f16to32(buf) {
  const u = new Uint16Array(buf);
  const o = new Float32Array(u.length);
  for (let i = 0; i < u.length; i++) {
    const x = u[i];
    const s = x >> 15 ? -1 : 1;
    const e = (x >> 10) & 31;
    const f = x & 1023;
    o[i] = e === 0 ? s * f * 2 ** -24 :
        e === 31   ? (f ? NaN : s * Infinity) :
                     s * (1 + f / 1024) * 2 ** (e - 15);
  }
  return o;
}

export function unit(v) {
  let n = 0;
  for (let i = 0; i < v.length; i++) n += v[i] * v[i];
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= n;
  return v;
}

/** Loads a rows x dim float16 embedding matrix and L2-normalizes every row. */
export const matrix = (path, rows) => once('m:' + path, async () => {
  const res = await fetch(new URL(path, DATA_BASE).href);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  const m = f16to32(await res.arrayBuffer());
  const d = m.length / rows;
  for (let r = 0; r < rows; r++) unit(m.subarray(r * d, (r + 1) * d));
  return {m, rows, d};
});

/** Loads a rows x dim float16 embedding matrix from `LOCAL_BASE` and L2-normalizes every row. */
export const localMatrix = (path, rows) => once('lm:' + path, async () => {
  const res = await fetch(new URL(path, LOCAL_BASE).href);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  const m = f16to32(await res.arrayBuffer());
  const d = m.length / rows;
  for (let r = 0; r < rows; r++) unit(m.subarray(r * d, (r + 1) * d));
  return {m, rows, d};
});

export const rowOf = (M, i) => M.m.subarray(i * M.d, (i + 1) * M.d);

/** Averages one or more unit vectors and returns a new unit-length vector. */
export function avgVectors(vecs, weights = null) {
  const d = vecs[0].length;
  const out = new Float32Array(d);
  for (let vi = 0; vi < vecs.length; vi++) {
    const v = vecs[vi];
    const w = weights ? weights[vi] : 1;
    for (let j = 0; j < d; j++) out[j] += v[j] * w;
  }
  return unit(out);
}

/** Row-wise L2-normalized average of multiple same-shape embedding matrices. */
export function avgMatrices(mats, weights = null) {
  const {rows, d} = mats[0];
  const m = new Float32Array(rows * d);
  for (let mi = 0; mi < mats.length; mi++) {
    const sm = mats[mi].m;
    const w = weights ? weights[mi] : 1;
    for (let i = 0; i < m.length; i++) m[i] += sm[i] * w;
  }
  for (let r = 0; r < rows; r++) unit(m.subarray(r * d, (r + 1) * d));
  return {m, rows, d};
}

/** Exact cosine similarity of `q` with every row of unit-length matrix `M`. */
export function simsTo(M, q) {
  const {m, rows, d} = M;
  const out = new Float32Array(rows);
  for (let r = 0, off = 0; r < rows; r++, off += d) {
    let s = 0;
    for (let j = 0; j < d; j++) s += m[off + j] * q[j];
    out[r] = s;
  }
  return out;
}

export function ordered(s, skip) {
  const idx = [];
  for (let i = 0; i < s.length; i++) if (!skip(i)) idx.push(i);
  return idx.sort((a, b) => s[b] - s[a] || a - b);
}

const packDir = new Map();
const packBuf = new Map();
const blobs = new Map();

export function regPacks(idx, base = DATA_BASE) {
  if (!idx || !idx.assets) return;
  for (const [rel, [p, o, l]] of Object.entries(idx.assets)) {
    packDir.set(rel, {p: new URL(idx.packs[p], base).href, o, l});
  }
}

export async function blobUrl(rel) {
  if (blobs.has(rel)) return blobs.get(rel);
  const e = packDir.get(rel);
  if (!e) return new URL(rel, DATA_BASE).href;
  if (!packBuf.has(e.p)) {
    packBuf.set(e.p, fetch(e.p).then((r) => {
      if (!r.ok) throw new Error(`${e.p}: HTTP ${r.status}`);
      return r.arrayBuffer();
    }));
  }
  const buf = await packBuf.get(e.p);
  if (!blobs.has(rel)) {
    blobs.set(rel, URL.createObjectURL(new Blob([new Uint8Array(buf, e.o, e.l)], {type: 'image/webp'})));
  }
  return blobs.get(rel);
}

export function cachedBlobUrl(rel) {
  return blobs.get(rel) || null;
}

/** An <img> that fades in cleanly once decoded from its packed WebP shard. */
export function img(rel, alt = '') {
  const e = h('img', {alt, draggable: 'false'});
  const cached = blobs.get(rel);
  if (cached) {
    e.src = cached;
    return e;
  }
  e.classList.add('img-loading');
  const done = () => e.classList.remove('img-loading');
  e.addEventListener('load', done, {once: true});
  e.addEventListener('error', done, {once: true});
  blobUrl(rel).then((u) => { e.src = u; }, done);
  return e;
}

/** Reflows hard-wrapped text and lowers ALL-CAPS radiology reports to sentence case. */
export function tidyReport(text) {
  let t = String(text || '')
              .replace(/\r/g, '')
              .replace(/\n(?!\s*\n|\s*\d+\.|\s*[A-Z][A-Za-z /]+:)/g, ' ')
              .replace(/[ \t]+/g, ' ');
  const letters = t.replace(/[^A-Za-z]/g, '');
  if (letters && t.replace(/[^A-Z]/g, '').length > 0.6 * letters.length) {
    t = t.toLowerCase().replace(
        /(^|[.!?:]\s+|\n\s*(?:\d+\.\s*)?)([a-z])/g,
        (m, a, b) => a + b.toUpperCase());
  }
  return t.trim();
}

/** Converts a relative similarity score inside `[lo, hi]` into 0..100 bar width. */
export function meterPct(score, best, worst) {
  const span = Math.max(0.001, best - worst);
  return Math.max(12, Math.min(100, Math.round(12 + 88 * ((score - worst) / span))));
}
