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

/** DOM helpers, text tokenization, and structured clinical report parser. */

/**
 * Creates an element. `on*` keys attach listeners; null/false values are skipped.
 * @param {string} tag
 * @param {?Object} attrs
 * @param {...*} kids
 * @return {!HTMLElement}
 */
export function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    e.append(k.nodeType ? k : document.createTextNode(String(k)));
  }
  return e;
}

/** Creates an SVG element. */
export function svg(tag, attrs, ...kids) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null) e.setAttribute(k, v);
  e.append(...kids.filter(Boolean));
  return e;
}

/** Makes a non-button container keyboard-activatable without nesting <button>s. */
export function clickable(el, fn) {
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.addEventListener('click', (ev) => {
    if (ev.target.closest('button, a, input, select')) return;
    fn(ev);
  });
  el.addEventListener('keydown', (ev) => {
    if (ev.target !== el) return;
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); fn(ev); }
  });
  return el;
}

export const plural = (n, word, pluralWord) => {
  const w = n === 1 ? word : (pluralWord || `${word}s`);
  return `${n.toLocaleString()} ${w}`;
};

export const formatPct = (v) => `${Math.round(v * 100)}%`;

export function debounce(fn, ms) {
  let t = 0;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

const STOP = new Set((
  'the and with there that this from have been were are was for not has again seen noted which may also into than both ' +
  'within without over under very more most some other then when where while will would could should about after before ' +
  'being does done only same such these those through upon between along since still impression findings finding ' +
  'chest radiograph view views frontal portable single study prior examination'
).split(' '));

export function stem(word) {
  let w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w.length > 5) w = w.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, '');
  return w;
}

/** @return {!Set<string>} Stems of meaningful clinical words in `text`. */
export function terms(text) {
  const out = new Set();
  for (const w of String(text || '').split(/[^A-Za-z]+/)) {
    if (w.length < 4 || STOP.has(w.toLowerCase())) continue;
    out.add(stem(w));
  }
  return out;
}

/** Wraps words in `text` whose stem matches `want` inside <mark>. */
export function marked(text, want) {
  if (!want || !want.size) return [text];
  const out = [];
  let last = 0;
  const re = /[A-Za-z]{4,}/g;
  let m;
  while ((m = re.exec(text))) {
    if (!want.has(stem(m[0]))) continue;
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(h('mark', {}, m[0]));
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const CLINICAL_ACRONYMS = [
  'PICC', 'AICD', 'ICD', 'SVC', 'IVC', 'IJ', 'EJ', 'ET', 'ETT', 'NG', 'OG', 'NGT', 'OGT',
  'AP', 'PA', 'CT', 'MRI', 'CTA', 'PCP', 'CHF', 'COPD', 'ARDS', 'ICU', 'BiPAP', 'CPAP',
  'RUL', 'RML', 'RLL', 'LUL', 'LLL', 'LV', 'RV', 'LA', 'RA', 'GI',
];

/** Strips synthetic de-identification consult lines, signatures, and pager tails. */
export function stripReportBoilerplate(raw) {
  let t = String(raw || '').replace(/\r/g, '');
  t = t.replace(/\bAddendum\s+(?:Begins|Ends)\b[:.]?/gi, '');
  t = t.replace(/"?Physician to Physician Radiology Consult Line:[^"\n]*"?/gi, '');
  t = t.replace(/I have personally reviewed the images for this examination and agreed\s+with the report transcribed above\.?/gi, '');
  t = t.replace(/\b\d+\.\s*FINDINGS OF THIS EXAMINATION[\s\S]*?(?:HOURS\.?|$)/gi, '');
  t = t.replace(/DISCUSSED WITH\s+dr\.[^\n.]*\.?/gi, '');
  t = t.replace(/(?:^|\n)\s*Signed\s*(?:$|\n)/gi, '\n');
  return t.trim();
}

/** Normalizes uppercase radiology dictations to clean sentence case while keeping clinical acronyms. */
export function normalizeClinicalCase(str) {
  let s = String(str || '').replace(/(\d+\.)([A-Za-z])/g, '$1 $2');
  const letters = s.replace(/[^A-Za-z]/g, '');
  if (letters && s.replace(/[^A-Z]/g, '').length > 0.52 * letters.length) {
    s = s.toLowerCase().replace(
        /(^|[.!?:]\s+|\n\s*(?:\d+\.\s*)?)([a-z])/g,
        (m, a, b) => a + b.toUpperCase());
    for (const ac of CLINICAL_ACRONYMS) {
      const re = new RegExp(`\\b${ac.toLowerCase()}\\b`, 'g');
      s = s.replace(re, ac);
    }
    s = s.replace(/\b([ctl])(\d+(?:-\d+)?)\b/g, (m, a, b) => a.toUpperCase() + b);
  }
  return s.trim();
}

/** Splits numbered radiological items (`1. ... 2. ...`) into structured entries. */
export function splitNumberedItems(body) {
  const compact = String(body || '').replace(/\s+/g, ' ').trim();
  if (!compact) return [];
  const parts = compact.split(/(?:^|\s+)(?=\d+\.\s+)/).map((p) => p.trim()).filter(Boolean);
  return parts.map((p) => {
    const m = p.match(/^(\d+)\.\s*(.*)$/);
    return m ? {num: m[1], text: m[2].trim()} : {num: null, text: p};
  });
}

/** Splits a Findings section into clean, scannable clinical paragraphs/clauses. */
function splitFindingsBlocks(body) {
  const rawParas = String(body || '')
      .split(/\n\s*\n+/)
      .map((p) => p.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  if (rawParas.length > 1) return rawParas;
  const single = rawParas[0] || '';
  if (!single) return [];
  const sentences = single.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) || [single];
  if (sentences.length <= 2) return [single];
  const groups = [];
  for (let i = 0; i < sentences.length; i += 2) {
    groups.push(sentences.slice(i, i + 2).join(' '));
  }
  return groups;
}

/** Extracts a concise, human-readable clinical summary headline from a structured report. */
function extractReportHeadline(impressions, findings) {
  const stripLeadIn = (str) => str
      .replace(/^(?:(?:single|two|serial|portable|upright|semiupright|semi-upright|erect|semierect|ap|pa|frontal|and|lateral|chest|radiographs?|views?|films?|study|studies|examination|\s)+(?:of\s+(?:the\s+)?chest\s+)?(?:dated\s+[^a-z]+\s+)?(?:again\s+)?(?:demonstrates?|shows?|reveals?)\s+)/i, '')
      .replace(/^(?:there\s+(?:is|are)\s+)/i, '')
      .replace(/\.$/, '')
      .trim();

  const isLowInfo = (str) => {
    const low = str.toLowerCase().trim();
    return (
      low.includes('no significant interval change') ||
      low.includes('no other significant interval change') ||
      low.includes('unchanged lines and tubes') ||
      low.includes('nondiagnostic imaging') ||
      /^no\s+(?:interval\s+change|pneumothorax|visualized\s+pneumothorax|large\s+pneumothorax|acute\s+bony)\.?$/i.test(low) ||
      /^medical\s+devices\s+are\s+stable\.?$/i.test(low) ||
      /^stable\s+and\s+standard\s+appearance/i.test(low)
    );
  };

  const allSentences = [];
  for (const src of [...impressions.map((x) => x.text), ...findings]) {
    const parts = src.split(/(?<=[a-z0-9])\.\s+/i).map((s) => s.trim()).filter(Boolean);
    for (const p of parts) {
      const cleaned = stripLeadIn(p);
      if (cleaned) allSentences.push(cleaned);
    }
  }

  let line = allSentences.find((s) => !isLowInfo(s)) || allSentences[0] || '';
  if (!line) return 'Clinical chest radiograph';
  line = line.charAt(0).toUpperCase() + line.slice(1);
  if (line.length > 84) {
    const cut = line.slice(0, 81).replace(/\s+\S*$/, '').replace(/[,;:]$/, '');
    line = `${cut}…`;
  }
  return line;
}

/**
 * Parses a raw radiology dictation into structured sections (`impressions`, `findings`, `other`, `headline`).
 * @param {string} rawText
 * @return {{
 *   cleanText: string,
 *   headline: string,
 *   impressions: !Array<{num: ?string, text: string}>,
 *   findings: !Array<string>,
 *   other: !Array<{heading: string, body: string}>
 * }}
 */
export function parseStructuredReport(rawText) {
  const stripped = stripReportBoilerplate(rawText);
  if (!stripped) {
    return {cleanText: '', headline: 'Clinical chest radiograph', impressions: [], findings: [], other: []};
  }
  const reflowed = stripped
      .replace(/\n(?!\s*\n|\s*\d+\.|\s*(?:FINDINGS|IMPRESSION|COMPARISON|INDICATION|HISTORY|TECHNIQUE|CONCLUSION|ADDENDUM)\s*:)/gi, ' ')
      .replace(/[ \t]+/g, ' ')
      .trim();

  const re = /(?:^|\n|\s)(FINDINGS|IMPRESSION|COMPARISON|INDICATION|HISTORY|TECHNIQUE|CONCLUSION|ADDENDUM)\s*:\s*/gi;
  const hits = [];
  let m;
  while ((m = re.exec(reflowed))) {
    hits.push({start: m.index, end: m.index + m[0].length, heading: m[1].toUpperCase()});
  }

  const rawSecs = [];
  if (!hits.length) {
    rawSecs.push({heading: 'IMPRESSION', body: normalizeClinicalCase(reflowed)});
  } else {
    if (hits[0].start > 0) {
      const pre = reflowed.slice(0, hits[0].start).trim();
      if (pre) rawSecs.push({heading: 'FINDINGS', body: normalizeClinicalCase(pre)});
    }
    for (let i = 0; i < hits.length; i++) {
      const nextStart = i + 1 < hits.length ? hits[i + 1].start : reflowed.length;
      const body = reflowed.slice(hits[i].end, nextStart).trim();
      if (body) rawSecs.push({heading: hits[i].heading, body: normalizeClinicalCase(body)});
    }
  }

  const impressions = [];
  const findings = [];
  const other = [];

  for (const sec of rawSecs) {
    if (sec.heading === 'IMPRESSION' || sec.heading === 'CONCLUSION') {
      impressions.push(...splitNumberedItems(sec.body));
    } else if (sec.heading === 'FINDINGS') {
      findings.push(...splitFindingsBlocks(sec.body));
    } else {
      other.push({heading: sec.heading.charAt(0) + sec.heading.slice(1).toLowerCase(), body: sec.body.replace(/\s+/g, ' ').trim()});
    }
  }

  const headline = extractReportHeadline(impressions, findings);
  return {cleanText: stripped, headline, impressions, findings, other};
}

/**
 * Renders a structured radiology report with a highlighted Impression callout,
 * numbered clinical items, and grouped Findings observations (never a raw text dump).
 * @param {!Object} parsed Output of `parseStructuredReport`
 * @param {{wantTerms?: ?Set<string>, findingsFirst?: boolean}=} opts
 * @return {!HTMLElement}
 */
export function renderStructuredReport(parsed, opts = {}) {
  const want = opts.wantTerms || null;
  const markText = (str) => (want && want.size ? marked(str, want) : [str]);

  if (!parsed.impressions.length && !parsed.findings.length && !parsed.other.length) {
    return h('p', {class: 'small muted'}, 'No clinical report recorded.');
  }

  const imprBlock = parsed.impressions.length ?
      h('div', {class: 'report-impr-card'},
          h('div', {class: 'report-sec-label is-impr'}, 'Impression'),
          parsed.impressions.length > 1 || parsed.impressions[0].num ?
              h('ol', {class: 'report-impr-list'},
                  parsed.impressions.map((item, idx) => h('li', {class: 'report-impr-item'},
                      h('span', {class: 'report-impr-num'}, item.num || String(idx + 1)),
                      h('span', {class: 'report-impr-text'}, ...markText(item.text))))) :
              h('p', {class: 'report-impr-single'}, ...markText(parsed.impressions[0].text))) :
      null;

  const findBlock = parsed.findings.length ?
      h('div', {class: 'report-find-card'},
          h('div', {class: 'report-sec-label'}, 'Findings'),
          h('div', {class: 'report-find-list'},
              parsed.findings.map((para) => h('p', {class: 'report-find-para'}, ...markText(para))))) :
      null;

  const otherBlocks = parsed.other.map((sec) =>
      h('div', {class: 'report-find-card'},
          h('div', {class: 'report-sec-label'}, sec.heading),
          h('p', {class: 'report-find-para'}, ...markText(sec.body))));

  const blocks = opts.findingsFirst ?
      [...otherBlocks, findBlock, imprBlock] :
      [imprBlock, findBlock, ...otherBlocks];

  return h('div', {class: 'structured-report'}, ...blocks.filter(Boolean));
}
