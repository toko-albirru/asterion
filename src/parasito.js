// ASTERION — PARASITOLOGI (backend). Dipanggil dari worker.js: /api/parasito/*
// Prinsip sama dengan Farmakologi: tidak ada isi yang dikarang. Semua teks berasal dari sinkronisasi sumber publik
// (CDC DPDx, halaman CDC Parasites, NCBI Taxonomy) atau entri admin, selalu membawa sumber (src + URL), tanggal,
// dan status (draft → pending → verified → published). Mahasiswa HANYA melihat data berstatus "published".
// Tidak ada kuis di modul ini.

import { usage, blockMsg } from "./d1meter.js";

const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const err = (m, s = 400, x = {}) => J({ err: m, ...x }, s);
const clip = (v, n) => String(v == null ? "" : v).replace(/\u0000/g, "").trim().slice(0, n);
const lc = (s) => clip(s, 300).toLowerCase().replace(/\s+/g, " ");
const int = (v, d = 0) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; };
const uniq = (a) => [...new Set(a)];
const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
const inList = (n) => new Array(n).fill("?").join(",");

export const STATUS = ["draft", "pending", "verified", "published"];
export const STATUS_ID = { draft: "Draft", pending: "Menunggu Verifikasi", verified: "Terverifikasi", published: "Dipublikasikan" };
// bidang isi (urutan = urutan tampil)
export const FIELDS = {
  overview: "Ringkasan", keypoints: "Poin Utama", taxonomy: "Klasifikasi (Taksonomi)", causal: "Agen Penyebab", lifecycle: "Siklus Hidup",
  transmission: "Penularan", geo: "Distribusi Geografis", risk: "Faktor Risiko", clinical: "Gambaran Klinis", morphology: "Morfologi (Identifikasi Mikroskopis)",
  diagnosis: "Diagnosis Laboratorium", treatment: "Terapi", prevention: "Pencegahan & Pengendalian", notes: "Catatan Lain",
};
export const GROUPS = {
  protozoa: "Protozoa", nematoda: "Cacing gelang (Nematoda)", cestoda: "Cacing pita (Cestoda)", trematoda: "Cacing isap (Trematoda)",
  acantho: "Acanthocephala", arthropoda: "Artropoda (ektoparasit & vektor)", fungi: "Jamur & Mikrosporidia", other: "Lainnya",
};
export const SRC_CODES = ["cdc_dpdx", "cdc_web", "cdc_hcp", "ncbi", "manual"];
const SYNC_ORDER = ["cdc_dpdx", "cdc_web", "cdc_hcp", "ncbi"];
const SOURCES = [
  ["cdc_dpdx", "CDC DPDx", "https://www.cdc.gov/dpdx/", "Identifikasi laboratorium parasit (agen penyebab, siklus hidup, distribusi, gambaran klinis, morfologi, diagnosis). Konten CDC berstatus domain publik; wajib mencantumkan sumber. Gambar tidak disalin."],
  ["cdc_web", "CDC Parasites (masyarakat)", "https://www.cdc.gov/parasites/", "Halaman kesehatan masyarakat CDC: gejala, penularan, faktor risiko, pencegahan, diagnosis, terapi."],
  ["cdc_hcp", "CDC Parasites (tenaga kesehatan)", "https://www.cdc.gov/parasites/hcp/", "Halaman klinis CDC untuk tenaga kesehatan: tata laksana & terapi."],
  ["ncbi", "NCBI Taxonomy", "https://www.ncbi.nlm.nih.gov/taxonomy", "Klasifikasi ilmiah (lineage), peringkat, nama umum & sinonim lewat E-utilities. Gratis, ±3 permintaan/detik tanpa kunci."],
  ["manual", "Entri Admin", "", "Data yang diketik admin (wajib mencantumkan rujukan pada isi/catatan)."],
];
const HOSTS = { cdc: "www.cdc.gov", ncbi: "eutils.ncbi.nlm.nih.gov" };

export const PS_DDL = [
  `CREATE TABLE IF NOT EXISTS ps_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ps_sources (code TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL DEFAULT '', descr TEXT NOT NULL DEFAULT '', enabled INTEGER NOT NULL DEFAULT 1, last_sync INTEGER, note TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS ps_entries (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL DEFAULT '', name TEXT NOT NULL, name_lc TEXT NOT NULL, grp TEXT NOT NULL DEFAULT '', taxon_id TEXT NOT NULL DEFAULT '', lineage TEXT NOT NULL DEFAULT '', summary TEXT NOT NULL DEFAULT '', dpdx_url TEXT NOT NULL DEFAULT '', cdc_url TEXT NOT NULL DEFAULT '', hcp_url TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'draft', active INTEGER NOT NULL DEFAULT 1, src TEXT NOT NULL DEFAULT 'manual', created INTEGER NOT NULL, updated INTEGER NOT NULL, verified_at INTEGER, updated_by TEXT NOT NULL DEFAULT '')`,
  `CREATE UNIQUE INDEX IF NOT EXISTS ux_pse_slug ON ps_entries (slug) WHERE slug <> ''`,
  `CREATE INDEX IF NOT EXISTS ix_pse_st ON ps_entries (status, active, grp)`,
  `CREATE INDEX IF NOT EXISTS ix_pse_nl ON ps_entries (name_lc)`,
  `CREATE TABLE IF NOT EXISTS ps_names (entry_id INTEGER NOT NULL, name TEXT NOT NULL, name_lc TEXT NOT NULL, kind TEXT NOT NULL, src TEXT NOT NULL DEFAULT 'manual', PRIMARY KEY (entry_id, name_lc, kind))`,
  `CREATE INDEX IF NOT EXISTS ix_psn_lc ON ps_names (name_lc)`,
  `CREATE TABLE IF NOT EXISTS ps_facts (id INTEGER PRIMARY KEY AUTOINCREMENT, entry_id INTEGER NOT NULL, field TEXT NOT NULL, value TEXT NOT NULL DEFAULT '', pending TEXT, src TEXT NOT NULL DEFAULT 'manual', sid TEXT NOT NULL DEFAULT '', reviewed TEXT NOT NULL DEFAULT '', updated INTEGER NOT NULL, UNIQUE (entry_id, field, src))`,
  `DROP INDEX IF EXISTS ix_psf_e`, // redundan: sudah tercakup UNIQUE (entry_id, field, src); hemat 1 row written per fakta baru
  `CREATE TABLE IF NOT EXISTS ps_bookmarks (u TEXT NOT NULL, ref INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (u, ref))`,
  `CREATE TABLE IF NOT EXISTS ps_recent (u TEXT NOT NULL, ref INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (u, ref))`,
  `CREATE INDEX IF NOT EXISTS ix_psr_u ON ps_recent (u, t)`,
  `CREATE TABLE IF NOT EXISTS ps_sync_state (entry_id INTEGER NOT NULL, src TEXT NOT NULL, t INTEGER NOT NULL, ok INTEGER NOT NULL, msg TEXT NOT NULL DEFAULT '', PRIMARY KEY (entry_id, src))`,
  `CREATE TABLE IF NOT EXISTS ps_sync_log (id INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER NOT NULL, u TEXT NOT NULL, src TEXT NOT NULL, act TEXT NOT NULL, ok INTEGER NOT NULL DEFAULT 1, n_in INTEGER NOT NULL DEFAULT 0, n_up INTEGER NOT NULL DEFAULT 0, n_skip INTEGER NOT NULL DEFAULT 0, msg TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS ps_audit (id INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER NOT NULL, u TEXT NOT NULL, act TEXT NOT NULL, ent TEXT NOT NULL DEFAULT '', ref INTEGER NOT NULL DEFAULT 0, detail TEXT NOT NULL DEFAULT '')`,
];

let ready = false;
async function psDb(env) {
  if (!env.DB) return null;
  if (!ready) {
    await env.DB.batch(PS_DDL.map((s) => env.DB.prepare(s)));
    await env.DB.batch(SOURCES.map((s) => env.DB.prepare("INSERT INTO ps_sources (code, name, url, descr) VALUES (?, ?, ?, ?) ON CONFLICT(code) DO UPDATE SET name = excluded.name, url = excluded.url, descr = excluded.descr WHERE name <> excluded.name OR url <> excluded.url OR descr <> excluded.descr").bind(...s)));
    ready = true;
  }
  return env.DB;
}
const audit = (db, u, act, ent, ref, detail) => db.prepare("INSERT INTO ps_audit (t, u, act, ent, ref, detail) VALUES (?, ?, ?, ?, ?, ?)").bind(Date.now(), u, act, ent || "", ref || 0, clip(detail, 600)).run();
const getMeta = async (db, k, d) => { const r = await db.prepare("SELECT v FROM ps_meta WHERE k = ?").bind(k).first(); return r ? r.v : d; };
async function byIds(db, sqlFn, ids) { const out = []; for (const part of chunk(uniq(ids), 80)) out.push(...(await db.prepare(sqlFn(inList(part.length))).bind(...part).all()).results); return out; }
function multiIns(db, table, cols, rows, opt) {
  const out = [], per = Math.max(1, Math.floor(100 / cols.length));
  for (const part of chunk(rows, per)) out.push(db.prepare((opt || "INSERT OR IGNORE") + " INTO " + table + " (" + cols.join(",") + ") VALUES " + part.map(() => "(" + cols.map(() => "?").join(",") + ")").join(",")).bind(...part.flat()));
  return out;
}

// ======================= PARSER HTML (tanpa DOM; dipakai Worker & Node) =======================
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", micro: "µ", mu: "μ", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", hellip: "…", times: "×", deg: "°", plusmn: "±", eacute: "é", egrave: "è", aacute: "á", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", uuml: "ü", ouml: "ö", auml: "ä", ccedil: "ç", beta: "β", alpha: "α", gamma: "γ", ge: "≥", le: "≤", rarr: "→", bull: "•", middot: "·", reg: "®", copy: "©", trade: "™" };
const cp = (n) => { try { return String.fromCodePoint(n); } catch { return ""; } };
export const decode = (s) => String(s).replace(/&#x([0-9a-f]+);/gi, (m, h) => cp(parseInt(h, 16))).replace(/&#(\d+);/g, (m, d) => cp(+d)).replace(/&([a-z][a-z0-9]*);/gi, (m, n) => (ENT[n] != null ? ENT[n] : ENT[n.toLowerCase()] != null ? ENT[n.toLowerCase()] : m));
const plain = (h) => decode(String(h).replace(/<[^>]+>/g, "")).replace(/[\s\u00a0]+/g, " ").trim();
const DROP = ["script", "style", "noscript", "svg", "nav", "header", "footer", "form", "button", "select", "iframe", "template", "head"];
function dropBlocks(h) { for (const t of DROP) h = h.replace(new RegExp("<" + t + "\\b[^>]*>[\\s\\S]*?<\\/" + t + ">", "gi"), ""); return h; }
const meta = (html, name) => { const m = html.match(new RegExp("<meta\\b[^>]*\\bname=\"" + name + "\"[^>]*\\bcontent=\"([^\"]*)\"", "i")) || html.match(new RegExp("<meta\\b[^>]*\\bcontent=\"([^\"]*)\"[^>]*\\bname=\"" + name + "\"", "i")); return m ? decode(m[1]).trim() : ""; };
export const pageTitle = (html) => { const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i); return m ? plain(m[1]) : ""; };

// HTML → baris. Judul diberi penanda \u0001<level>\u0002<teks>\u0003. Gambar dibuang (angka siklus hidup dipertahankan sebagai "(n)").
export function htmlToLines(html) {
  let h = String(html).replace(/<!--[\s\S]*?-->/g, "");
  h = dropBlocks(h);
  const mm = h.match(/<main\b[\s\S]*?<\/main>/i); if (mm) h = mm[0];
  h = h.replace(/<img\b[^>]*\balt\s*=\s*"The number (\d+)"[^>]*>/gi, " ($1) ").replace(/<img\b[^>]*>/gi, "");
  h = h.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (m, n, t) => "\n\u0001" + n + "\u0002" + plain(t) + "\u0003\n");
  h = h.replace(/<(b|strong)\b[^>]*>([^<]*)<\/\1>/gi, (m, t, x) => (x.trim() ? "**" + x.trim() + "**" : ""));
  h = h.replace(/<li\b[^>]*>/gi, "\n- ").replace(/<\/li>/gi, "").replace(/<\/t[dh]>/gi, " | ").replace(/<\/tr>/gi, "\n").replace(/<(br|hr)\b[^>]*>/gi, "\n");
  h = h.replace(/<\/(p|div|section|article|ul|ol|table|figure|figcaption|blockquote|dl|dd|dt|tbody|thead)>/gi, "\n").replace(/<[^>]+>/g, "");
  return decode(h).split("\n").map((l) => l.replace(/[ \t\u00a0]+/g, " ").trim()).map((l) => (l.includes(" | ") || l.endsWith(" |") ? l.replace(/(\s*\|\s*)+$/, "").replace(/(\|\s*){2,}/g, "| ") : l)).filter((l) => l && l !== "-" && l !== "**");
}
const isList = (l) => /^- /.test(l), isRow = (l) => l.includes(" | ");
export function joinLines(lines) {
  let out = "", prev = "";
  for (const l of lines) { const kind = isList(l) ? "li" : isRow(l) ? "row" : "p"; out += (out ? (kind === prev && kind !== "p" ? "\n" : "\n\n") : "") + l; prev = kind; }
  return out.trim();
}
const STOP_LINE = /^(DPDx is an educational resource|Last Reviewed:|Page last reviewed|Content source:?$|Sources and Page Info|Email Address$|Get Email Updates|Share to )/i;
const STOP_HEAD = /^(on this page|about this page|sources? and page info|related (pages|topics)|contact us|get email updates|content source)/i;
const MAP = [
  [/^key points?$/i, "keypoints"], [/^(what (it|[\w\s-]{1,30}) is|overview|introduction)$/i, "overview"],
  [/^causal agents?/i, "causal"], [/^life ?cycle/i, "lifecycle"], [/^geographic(al)? distribution/i, "geo"],
  [/^(clinical (presentation|features?|manifestations?|signs?)|signs and symptoms|symptoms?)\b/i, "clinical"],
  [/^(who is at risk|risk factors?)/i, "risk"], [/^(how (it|[\w\s-]{1,30}) spreads?|causes( and spread)?|transmission)\b/i, "transmission"],
  [/^(laboratory (diagnosis|identification)|diagnosis|testing( and diagnosis)?|clinical testing and diagnosis)\b/i, "diagnosis"],
  [/^(treatment|clinical treatment|clinical care|treating)\b/i, "treatment"], [/^(preventi(on|ng)|prevention and control|control)\b/i, "prevention"],
];
const fieldOf = (t) => { for (const [re, f] of MAP) if (re.test(t.trim())) return f; return ""; };
const SKIP_HEAD = /^(resources?|references?|publications?|bench aids|additional resources?)$/i;
const GALLERY = /^Figure\s+[A-Z0-9]+\s*[:.]/i;
// → { facts: {field: teks}, intro: [...] }
export function parseSections(html) {
  const lines = htmlToLines(html), blocks = []; let cur = { level: 0, title: "", lines: [] }, stop = false; blocks.push(cur);
  for (const l of lines) {
    if (stop) break;
    if (l[0] === "\u0001") { const m = l.match(/^\u0001(\d)\u0002([\s\S]*?)\u0003$/); if (!m || !m[2].trim()) continue; if (STOP_HEAD.test(m[2].trim())) { stop = true; break; } cur = { level: +m[1], title: m[2].trim(), lines: [] }; blocks.push(cur); continue; }
    if (STOP_LINE.test(l)) { stop = true; break; }
    cur.lines.push(l);
  }
  const acc = {}, seen = new Set(), add = (f, ls) => { if (ls.length) (acc[f] = acc[f] || []).push(...ls); };
  let curF = "", curL = 9;
  for (const b of blocks) {
    if (!b.level) continue;
    if (b.level === 1) continue;
    if (SKIP_HEAD.test(b.title)) { curF = "skip"; curL = b.level; continue; }
    const f = fieldOf(b.title);
    if (f) { curF = f; curL = b.level; add(f, b.lines); continue; }
    if (b.level >= 4 && b.lines.some((x) => GALLERY.test(x))) { // galeri gambar: simpan deskripsi morfologi unik, buang keterangan "Figure A:"
      const ds = b.lines.filter((x) => !GALLERY.test(x)).filter((x) => { const k = x.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
      if (ds.length) add("morphology", ["**" + b.title + "**", ...ds]);
      continue;
    }
    if (curF === "skip" && b.level > curL) continue;
    if (curF && b.level > curL) { add(curF, ["**" + b.title + "**", ...b.lines]); continue; }
    curF = "notes"; curL = b.level; add("notes", ["**" + b.title + "**", ...b.lines]);
  }
  const facts = {};
  for (const [f, ls] of Object.entries(acc)) { let t = joinLines(ls); if (t.length > 12000) t = t.slice(0, t.lastIndexOf("\n", 12000) > 6000 ? t.lastIndexOf("\n", 12000) : 12000) + "\n\n…"; if (t) facts[f] = t; }
  return { facts, intro: blocks[0].lines };
}
const cdcUrl = (u, base) => { try { const x = new URL(u, base); return x.protocol === "https:" && x.hostname === HOSTS.cdc ? x.origin + x.pathname : ""; } catch { return ""; } };
export function parseDpdx(html, url) {
  const r = parseSections(html), title = pageTitle(html).replace(/^CDC\s*-\s*DPDx\s*-\s*/i, "").trim();
  let link = "";
  const i = html.search(/<h[1-6][^>]*>\s*Treatment Information/i);
  if (i >= 0) { const m = html.slice(i, i + 2500).match(/href\s*=\s*"([^"#]+)"/i); if (m) { link = cdcUrl(decode(m[1]), url); if (/\/dpdx\//.test(link)) link = ""; } }
  const sp = r.intro.find((l) => /^\*?\[?[A-Z][a-z]+ [a-z]+/.test(l) && l.length < 200 && !/^(Related Pages|Print|Minus)/.test(l)) || "";
  return { title, facts: r.facts, reviewed: meta(html, "cdc:last_reviewed"), treatUrl: link, species: sp };
}
export function parseCdcWeb(html, url) {
  const r = parseSections(html), title = pageTitle(html).split("|")[0].trim(); let hcp = "";
  for (const m of html.matchAll(/href\s*=\s*"([^"#]*\/hcp\/(?:clinical-care|treatment|clinical-guidance|clinical-overview)[^"#]*)"/gi)) { hcp = cdcUrl(decode(m[1]), url); if (hcp) break; }
  return { title, facts: r.facts, reviewed: meta(html, "cdc:last_reviewed"), hcpUrl: hcp };
}
const DENY = new Set(["diagnosticprocedures", "monthlycasestudies"]);
// Daftar A–Z DPDx → [{slug,url,name,aliases:[{n,org}]}]
export function parseAZ(html) {
  const h = dropBlocks(String(html).replace(/<!--[\s\S]*?-->/g, "")), by = new Map();
  for (const m of h.matchAll(/<a\b[^>]*\bhref\s*=\s*"([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const u = cdcUrl(decode(m[1]), "https://www.cdc.gov/dpdx/az.html"), sm = u.match(/\/dpdx\/([a-z0-9_]+)\/index\.html$/i); if (!sm || DENY.has(sm[1].toLowerCase())) continue;
    const n = plain(m[2]); if (!n) continue; const org = /<(em|i)\b/i.test(m[2]);
    const e = by.get(sm[1]) || { slug: sm[1], url: u, aliases: [] }; if (!e.aliases.some((a) => a.n.toLowerCase() === n.toLowerCase())) e.aliases.push({ n, org }); by.set(sm[1], e);
  }
  return [...by.values()].map((e) => { const non = e.aliases.filter((a) => !a.org); const nm = (non.find((a) => !/[(,]/.test(a.n)) || non[0] || e.aliases[0]).n; return { ...e, name: nm }; });
}
export const organismQuery = (n) => { const m = String(n).replace(/\(.*?\)/g, " ").match(/\b([A-Z][a-z]+)\s+([a-z]{3,})\b/); return m ? m[1] + " " + m[2] : ""; };
const NCBI_GRP = [["nematoda", "nematoda"], ["cestoda", "cestoda"], ["trematoda", "trematoda"], ["acanthocephala", "acantho"], ["arthropoda", "arthropoda"], ["microsporidia", "fungi"], ["fungi", "fungi"],
  ["apicomplexa", "protozoa"], ["euglenozoa", "protozoa"], ["metamonada", "protozoa"], ["amoebozoa", "protozoa"], ["heterolobosea", "protozoa"], ["ciliophora", "protozoa"], ["stramenopiles", "protozoa"], ["parabasalia", "protozoa"]];
export function groupFromLineage(l) { const t = String(l).toLowerCase().split(/;\s*/).map((x) => x.trim()); for (const [k, g] of NCBI_GRP) if (t.includes(k)) return g; return ""; }
export function parseTaxXml(x) {
  const g = (re) => { const m = x.match(re); return m ? decode(m[1]).trim() : ""; };
  const lineage = g(/<Lineage>([^<]*)<\/Lineage>/), id = g(/<TaxId>(\d+)<\/TaxId>/); if (!id) return null;
  const names = [...x.matchAll(/<(CommonName|GenbankCommonName|Synonym)>([^<]+)<\/\1>/g)].map((m) => ({ n: decode(m[2]).trim(), k: m[1] === "Synonym" ? "synonym" : "common" }));
  return { id, name: g(/<ScientificName>([^<]*)<\/ScientificName>/), rank: g(/<Rank>([^<]*)<\/Rank>/), lineage, names };
}

// ======================= PENGAMBIL DATA (hanya host yang diizinkan) =======================
async function xf(url, host, accept) {
  const u = new URL(url); if (u.protocol !== "https:" || u.hostname !== host) throw new Error("host tidak diizinkan");
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 15000);
  try { const r = await fetch(url, { signal: ac.signal, headers: { accept: accept || "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8", "accept-language": "en-US,en;q=0.9", "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 AsterionEdu/1.0" } }); if (r.status === 404) return null; if (!r.ok) throw new Error("HTTP " + r.status + (r.status === 403 ? " (ditolak server sumber)" : "")); return await r.text(); }
  finally { clearTimeout(tm); }
}
const short = (v) => { const s = String(v || "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim(); const m = s.match(/^(.{20,300}?[.!?])(\s|$)/); return m ? m[1] : s.slice(0, 280); };

// ======================= PENYIMPANAN FAKTA (aman: tidak menimpa data terbit) =======================
async function saveFacts(db, id, facts, src, sid, reviewed, published) {
  const t = Date.now(), entries = Object.entries(facts || {}).filter(([f, v]) => FIELDS[f] && clip(v, 12100)); if (!entries.length) return { ins: 0, upd: 0, pend: 0 };
  const have = new Map((await db.prepare("SELECT id, field, value FROM ps_facts WHERE entry_id = ? AND src = ?").bind(id, src).all()).results.map((x) => [x.field, x])), st = []; let ins = 0, upd = 0, pend = 0;
  for (const [f, v] of entries) {
    const val = clip(v, 12100), ex = have.get(f);
    if (!ex) { st.push(db.prepare("INSERT INTO ps_facts (entry_id, field, value, src, sid, reviewed, updated) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, f, val, src, sid, reviewed || "", t)); ins++; }
    else if (ex.value !== val) { if (published) { st.push(db.prepare("UPDATE ps_facts SET pending = ?, updated = ? WHERE id = ?").bind(val, t, ex.id)); pend++; } else { st.push(db.prepare("UPDATE ps_facts SET value = ?, pending = NULL, sid = ?, reviewed = ?, updated = ? WHERE id = ?").bind(val, sid, reviewed || "", t, ex.id)); upd++; } }
  }
  if (st.length) await db.batch(st);
  return { ins, upd, pend };
}
async function setNames(db, id, list, src) { // list: [{n,k}]
  const want = new Map(); for (const x of list) { const n = clip(x.n, 160); if (n) want.set(x.k + "|" + lc(n), { n, k: x.k }); }
  const have = (await db.prepare("SELECT name_lc, kind FROM ps_names WHERE entry_id = ? AND src = ?").bind(id, src).all()).results, hk = new Set(have.map((x) => x.kind + "|" + x.name_lc)), st = [];
  for (const [key, x] of want) if (!hk.has(key)) st.push(db.prepare("INSERT OR IGNORE INTO ps_names (entry_id, name, name_lc, kind, src) VALUES (?, ?, ?, ?, ?)").bind(id, x.n, lc(x.n), x.k, src));
  if (st.length) await db.batch(st);
}

// ======================= SINKRONISASI =======================
async function syncDpdx(db, env, e, pre) {
  if (!e.dpdx_url) return { ok: 2, msg: "tidak ada URL DPDx" };
  const html = pre != null ? pre : await xf(e.dpdx_url, HOSTS.cdc); if (!html) return { ok: 2, msg: "halaman DPDx tidak ditemukan (404)" };
  const r = parseDpdx(html, e.dpdx_url), got = Object.keys(r.facts); if (!got.length) return { ok: 2, msg: "halaman terbaca tetapi tidak ada bagian dikenal — struktur halaman mungkin berubah" };
  const pub = e.status === "published", fx = await saveFacts(db, e.id, r.facts, "cdc_dpdx", e.dpdx_url, r.reviewed, pub), st = [];
  const sum = r.facts.causal ? short(r.facts.causal) : "";
  st.push(db.prepare("UPDATE ps_entries SET summary = CASE WHEN summary = '' THEN ? ELSE summary END, cdc_url = CASE WHEN cdc_url = '' THEN ? ELSE cdc_url END, name = CASE WHEN updated_by = 'import' AND ? <> '' THEN ? ELSE name END, name_lc = CASE WHEN updated_by = 'import' AND ? <> '' THEN ? ELSE name_lc END, updated = ? WHERE id = ?").bind(sum, r.treatUrl, clip(r.title, 160), clip(r.title, 160), clip(r.title, 160), lc(r.title), Date.now(), e.id));
  const chg = fx.ins || fx.upd || (!e.summary && sum) || (!e.cdc_url && r.treatUrl) || (e.updated_by === "import" && clip(r.title, 160) && clip(r.title, 160) !== e.name);
  if (!chg) st.length = 0;
  if (st.length) await db.batch(st);
  return { ok: 1, msg: "ok · bidang: " + got.join(", ") + (r.treatUrl ? " · tautan terapi ditemukan" : "") + (fx.pend ? " · " + fx.pend + " pembaruan menunggu persetujuan" : "") };
}
async function syncWeb(db, env, e, src, pre) {
  const url = src === "cdc_hcp" ? e.hcp_url : e.cdc_url; if (!url) return { ok: 2, msg: "belum ada tautan " + (src === "cdc_hcp" ? "halaman klinis (hcp)" : "halaman CDC") + " — jalankan sinkron DPDx/CDC dulu atau isi manual" };
  const html = pre != null ? pre : await xf(cdcUrl(url, url), HOSTS.cdc); if (!html) return { ok: 2, msg: "halaman tidak ditemukan (404)" };
  const r = parseCdcWeb(html, url), got = Object.keys(r.facts); if (!got.length) return { ok: 2, msg: "tidak ada bagian dikenal pada halaman" };
  const fx = await saveFacts(db, e.id, r.facts, src, url, r.reviewed, e.status === "published");
  if (src === "cdc_web" && r.hcpUrl) await db.prepare("UPDATE ps_entries SET hcp_url = ? WHERE id = ? AND hcp_url = ''").bind(r.hcpUrl, e.id).run();
  return { ok: 1, msg: "ok · bidang: " + got.join(", ") + (src === "cdc_web" && r.hcpUrl ? " · tautan klinis ditemukan" : "") + (fx.pend ? " · " + fx.pend + " menunggu persetujuan" : "") };
}
async function syncNcbi(db, env, e) {
  const names = (await db.prepare("SELECT name FROM ps_names WHERE entry_id = ? AND kind = 'organism' ORDER BY rowid LIMIT 4").bind(e.id).all()).results.map((x) => organismQuery(x.name)).filter(Boolean);
  const q = uniq(names.length ? names : [organismQuery(e.name)].filter(Boolean)); if (!q.length) return { ok: 2, msg: "tidak ada nama ilmiah (organisme) untuk dicari" };
  const key = env.NCBI_API_KEY ? "&api_key=" + encodeURIComponent(env.NCBI_API_KEY) : "", base = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/";
  for (const n of q) {
    const js = await xf(base + "esearch.fcgi?db=taxonomy&retmode=json&tool=asterion&term=" + encodeURIComponent('"' + n + '"[Scientific Name]') + key, HOSTS.ncbi, "application/json"); let id = "";
    try { id = ((JSON.parse(js || "{}").esearchresult || {}).idlist || [])[0] || ""; } catch { id = ""; }
    if (!id) continue;
    const tx = parseTaxXml((await xf(base + "efetch.fcgi?db=taxonomy&retmode=xml&tool=asterion&id=" + encodeURIComponent(id) + key, HOSTS.ncbi, "application/xml")) || ""); if (!tx) continue;
    const grp = groupFromLineage(tx.lineage), parts = tx.lineage.split(/;\s*/).filter((x) => x && x !== "cellular organisms");
    const val = ["Nama ilmiah: " + tx.name, tx.rank && "Peringkat: " + tx.rank, parts.length && "Lineage: " + parts.join(" › "), "NCBI TaxID: " + tx.id, uniq(tx.names.filter((x) => x.k === "common").map((x) => x.n)).length && "Nama umum: " + uniq(tx.names.filter((x) => x.k === "common").map((x) => x.n)).join(", ")].filter(Boolean).join("\n");
    const fxn = await saveFacts(db, e.id, { taxonomy: val }, "ncbi", "https://www.ncbi.nlm.nih.gov/Taxonomy/Browser/wwwtax.cgi?id=" + tx.id, "", e.status === "published");
    await setNames(db, e.id, tx.names.slice(0, 12).map((x) => ({ n: x.n, k: x.k })), "ncbi");
    if (fxn.ins || fxn.upd || !e.taxon_id || (!e.lineage && parts.length) || (!e.grp && grp)) await db.prepare("UPDATE ps_entries SET taxon_id = CASE WHEN taxon_id = '' THEN ? ELSE taxon_id END, lineage = CASE WHEN lineage = '' THEN ? ELSE lineage END, grp = CASE WHEN grp = '' THEN ? ELSE grp END, updated = ? WHERE id = ?").bind(tx.id, parts.join("; "), grp, Date.now(), e.id).run();
    return { ok: 1, msg: "ok · TaxID " + tx.id + " (" + tx.name + ")" + (grp ? " · kelompok: " + GROUPS[grp] : " · kelompok tidak dapat dipetakan dari lineage") };
  }
  return { ok: 2, msg: "tidak ditemukan di NCBI Taxonomy: " + q.join(", ") };
}
export async function syncOne(db, env, e, src, u, pre) {
  let r; try { r = src === "cdc_dpdx" ? await syncDpdx(db, env, e, pre) : src === "ncbi" ? await syncNcbi(db, env, e) : await syncWeb(db, env, e, src, pre); } catch (x) { r = { ok: 0, msg: "gagal: " + clip(x && x.message, 120) }; }
  try { await db.prepare("INSERT INTO ps_sync_state (entry_id, src, t, ok, msg) VALUES (?, ?, ?, ?, ?) ON CONFLICT(entry_id, src) DO UPDATE SET t = excluded.t, ok = excluded.ok, msg = excluded.msg").bind(e.id, src, Date.now(), r.ok, clip(r.msg, 300)).run(); } catch { /* status tak tercatat */ }
  return { id: e.id, name: e.name, src, ok: r.ok, r: r.msg };
}

// ======================= tautan ke Farmakologi (opsional) =======================
async function relatedDrugs(db, text) {
  try {
    const words = uniq((String(text).toLowerCase().match(/[a-z][a-z-]{4,}/g) || [])).slice(0, 320), out = new Map();
    for (const part of chunk(words, 80)) for (const r of (await db.prepare(`SELECT DISTINCT d.id, d.generic FROM fm_drug_names n JOIN fm_drugs d ON d.id = n.drug_id WHERE d.status = 'published' AND d.active = 1 AND n.name_lc IN (${inList(part.length)})`).bind(...part).all()).results) out.set(r.id, r.generic);
    return [...out].map(([id, name]) => ({ id, name })).slice(0, 12);
  } catch { return []; } // tabel Farmakologi belum ada
}

// ======================= API =======================
const pub = "e.status = 'published' AND e.active = 1";
const eRow = (e) => ({ id: e.id, name: e.name, grp: e.grp, summary: e.summary, status: e.status });
export async function parasitoApi(request, env, a, path, url, body, M) {
  const db = await psDb(env).catch((e) => { console.error(e); return null; });
  if (!db) return err(env.DB ? "Database Parasitologi belum siap." : "D1 belum terpasang.", 503);
  const qp = (k) => url.searchParams.get(k) || "", t = Date.now(), u = a.u;
  try {
    if (path.startsWith("admin/")) { if (!a.admin) return err("Khusus admin.", 403); return await admin(db, a, path.slice(6), qp, body, M, t, env); }
    if (path === "meta") return J({ fields: FIELDS, groups: GROUPS, status: STATUS_ID, sources: Object.fromEntries(SOURCES.map((s) => [s[0], { name: s[1], url: s[2] }])) });
    if (path === "home") {
      const c = (await db.prepare(`SELECT COUNT(*) n FROM ps_entries e WHERE ${pub}`).first()).n;
      const gs = (await db.prepare(`SELECT grp, COUNT(*) n FROM ps_entries e WHERE ${pub} GROUP BY grp`).all()).results;
      const rc = (await db.prepare(`SELECT e.id, e.name, e.grp FROM ps_recent r JOIN ps_entries e ON e.id = r.ref WHERE r.u = ? AND ${pub} ORDER BY r.t DESC LIMIT 8`).bind(u).all()).results;
      const sv = (await db.prepare(`SELECT e.id, e.name FROM ps_bookmarks b JOIN ps_entries e ON e.id = b.ref WHERE b.u = ? AND ${pub} ORDER BY b.t DESC LIMIT 8`).bind(u).all()).results;
      return J({ total: c, groups: gs, recent: rc, saved: sv });
    }
    if (path === "suggest") {
      const s = lc(qp("q")); if (!s) return J({ items: [] });
      const adm = a.admin && qp("adm") === "1", vis = adm ? "e.active IN (0,1)" : pub, upto = s.slice(0, -1) + String.fromCharCode(s.charCodeAt(s.length - 1) + 1);
      let rows = (await db.prepare(`SELECT n.entry_id, n.name, n.kind, e.name ename, e.grp FROM ps_names n JOIN ps_entries e ON e.id = n.entry_id WHERE ${vis} AND n.name_lc >= ? AND n.name_lc < ? ORDER BY length(n.name) LIMIT 40`).bind(s, upto).all()).results;
      if (rows.length < 10 && s.length >= 2) rows = rows.concat((await db.prepare(`SELECT n.entry_id, n.name, n.kind, e.name ename, e.grp FROM ps_names n JOIN ps_entries e ON e.id = n.entry_id WHERE ${vis} AND instr(n.name_lc, ?) > 0 ORDER BY length(n.name) LIMIT 30`).bind(s).all()).results);
      const seen = new Set(), items = []; for (const r of rows) { if (seen.has(r.entry_id)) continue; seen.add(r.entry_id); items.push({ id: r.entry_id, name: r.ename, matched: r.name.toLowerCase() === r.ename.toLowerCase() ? "" : r.name, sub: GROUPS[r.grp] || "" }); if (items.length >= 12) break; }
      return J({ items });
    }
    if (path === "list") {
      const q = lc(qp("q")), grp = qp("grp"), pg = Math.max(0, int(qp("pg"))); let w = pub; const b = [];
      if (q) { w += " AND e.id IN (SELECT entry_id FROM ps_names WHERE instr(name_lc, ?) > 0)"; b.push(q); }
      if (GROUPS[grp]) { w += " AND e.grp = ?"; b.push(grp); } else if (grp === "none") w += " AND e.grp = ''";
      const total = (await db.prepare(`SELECT COUNT(*) n FROM ps_entries e WHERE ${w}`).bind(...b).first()).n;
      const rows = (await db.prepare(`SELECT e.id, e.name, e.grp, e.summary, e.status FROM ps_entries e WHERE ${w} ORDER BY e.name_lc LIMIT 40 OFFSET ${pg * 40}`).bind(...b).all()).results;
      const org = new Map(); for (const r of await byIds(db, (x) => `SELECT entry_id, name FROM ps_names WHERE kind = 'organism' AND entry_id IN (${x}) ORDER BY rowid`, rows.map((r) => r.id))) { const l = org.get(r.entry_id) || []; if (l.length < 3) l.push(r.name); org.set(r.entry_id, l); }
      const gs = (await db.prepare(`SELECT grp, COUNT(*) n FROM ps_entries e WHERE ${pub} GROUP BY grp`).all()).results;
      return J({ total, pg, rows: rows.map((r) => ({ ...eRow(r), organisms: org.get(r.id) || [] })), groups: gs });
    }
    if (path.startsWith("entry/") && M === "GET") {
      const id = int(path.slice(6)), e = await db.prepare(`SELECT * FROM ps_entries e WHERE ${pub} AND id = ?`).bind(id).first(); if (!e) return err("Data tidak ditemukan atau belum dipublikasikan.", 404);
      const names = (await db.prepare("SELECT name, kind, src FROM ps_names WHERE entry_id = ? ORDER BY kind, name").bind(id).all()).results;
      const facts = (await db.prepare("SELECT id, field, value, src, sid, reviewed, updated FROM ps_facts WHERE entry_id = ? AND value <> '' ORDER BY field, src").bind(id).all()).results;
      const order = Object.keys(FIELDS); facts.sort((x, y) => order.indexOf(x.field) - order.indexOf(y.field));
      const same = e.grp ? (await db.prepare(`SELECT e.id, e.name FROM ps_entries e WHERE ${pub} AND e.grp = ? AND e.id <> ? ORDER BY e.name_lc LIMIT 14`).bind(e.grp, id).all()).results : [];
      const bm = await db.prepare("SELECT 1 x FROM ps_bookmarks WHERE u = ? AND ref = ?").bind(u, id).first();
      await db.prepare("INSERT INTO ps_recent (u, ref, t) VALUES (?, ?, ?) ON CONFLICT(u, ref) DO UPDATE SET t = excluded.t WHERE ps_recent.t < excluded.t - 600000").bind(u, id, t).run();
      const drugs = await relatedDrugs(db, facts.filter((f) => f.field === "treatment").map((f) => f.value).join("\n"));
      return J({ entry: { id: e.id, name: e.name, grp: e.grp, summary: e.summary, taxon_id: e.taxon_id, lineage: e.lineage, dpdx_url: e.dpdx_url, cdc_url: e.cdc_url, hcp_url: e.hcp_url, updated: e.updated, status: e.status }, names, facts, same, drugs, bookmarked: !!bm });
    }
    if (path === "compare") {
      const out = []; for (const id of [int(qp("a")), int(qp("b"))]) {
        const e = await db.prepare(`SELECT * FROM ps_entries e WHERE ${pub} AND id = ?`).bind(id).first(); if (!e) return err("Salah satu data tidak ditemukan.", 404);
        out.push({ id, name: e.name, grp: e.grp, facts: (await db.prepare("SELECT field, value, src, sid FROM ps_facts WHERE entry_id = ? AND value <> ''").bind(id).all()).results });
      }
      return J({ items: out });
    }
    if (path === "bookmark" && M === "POST") {
      const id = int(body.id); if (body.on) { if (!(await db.prepare(`SELECT 1 x FROM ps_entries e WHERE ${pub} AND id = ?`).bind(id).first())) return err("Data tidak ditemukan.", 404); await db.prepare("INSERT OR REPLACE INTO ps_bookmarks (u, ref, t) VALUES (?, ?, ?)").bind(u, id, t).run(); } else await db.prepare("DELETE FROM ps_bookmarks WHERE u = ? AND ref = ?").bind(u, id).run();
      return J({ ok: 1, on: !!body.on });
    }
    if (path === "bookmarks") return J({ rows: (await db.prepare(`SELECT e.id, e.name, e.grp FROM ps_bookmarks b JOIN ps_entries e ON e.id = b.ref WHERE b.u = ? AND ${pub} ORDER BY b.t DESC LIMIT 200`).bind(u).all()).results });
    return err("Tidak ditemukan.", 404);
  } catch (e) { console.error("parasito", path, e); return err("Terjadi kesalahan pada server Parasitologi." + (a.admin ? " Detail: " + clip(e && e.message, 220) : ""), 500); }
}

// ---------- ADMIN ----------
async function admin(db, a, p, qp, body, M, t, env) {
  const u = a.u, PS = 30, pg = Math.max(0, int(qp("pg"))), stOf = (v, d = "draft") => (STATUS.includes(v) ? v : d);
  if (M === "POST" && ["sync-all", "sync", "index/save", "ingest"].includes(p)) { const d1 = await usage(db, env); if (d1.blocked) return err(blockMsg(d1), 423, { d1 }); }
  if (p === "d1") return J(await usage(db, env));
  if (p === "stats") {
    const one = async (s) => (await db.prepare(s).first()) || {};
    const e = await one("SELECT COUNT(*) n, SUM(status='published') pub, SUM(status='pending') pen, SUM(status='draft') dr, SUM(status='verified') ver FROM ps_entries");
    const o = await one("SELECT (SELECT COUNT(*) FROM ps_facts) facts, (SELECT COUNT(*) FROM ps_facts WHERE pending IS NOT NULL) pend, (SELECT COUNT(*) FROM ps_entries WHERE grp = '') nogrp");
    const src = (await db.prepare("SELECT s.code, s.name, s.url, s.descr, s.enabled, s.last_sync, s.note, (SELECT COUNT(*) FROM ps_facts f WHERE f.src = s.code) facts FROM ps_sources s").all()).results;
    const st = (await db.prepare("SELECT src, COUNT(*) n, SUM(ok = 1) good, SUM(ok = 2) nf, SUM(ok = 0) bad FROM ps_sync_state GROUP BY src").all()).results;
    for (const s of src) { const z = st.find((x) => x.src === s.code); s.can_sync = SYNC_ORDER.includes(s.code); s.synced = z ? z.n : 0; s.good = z ? z.good : 0; s.notfound = z ? z.nf : 0; s.bad = z ? z.bad : 0; }
    return J({ d1: await usage(db, env), entries: e, other: o, sources: src });
  }
  if (p === "sources" && M === "POST") { await db.prepare("UPDATE ps_sources SET enabled = ?, note = ? WHERE code = ?").bind(body.enabled ? 1 : 0, clip(body.note, 300), clip(body.code, 20)).run(); await audit(db, u, "sumber.ubah", "source", 0, body.code); return J({ ok: 1 }); }
  if (p === "log") return J({ sync: (await db.prepare("SELECT * FROM ps_sync_log ORDER BY id DESC LIMIT 40").all()).results, audit: (await db.prepare("SELECT * FROM ps_audit ORDER BY id DESC LIMIT 80").all()).results, state: (await db.prepare("SELECT s.src, s.ok, s.msg, s.t, e.name FROM ps_sync_state s JOIN ps_entries e ON e.id = s.entry_id WHERE s.ok <> 1 ORDER BY s.t DESC LIMIT 40").all()).results });

  if (p === "entries" && M === "GET") {
    const q = lc(qp("q")), st = qp("st"), grp = qp("grp"); let w = "1=1"; const b = [];
    if (q) { w += " AND e.id IN (SELECT entry_id FROM ps_names WHERE instr(name_lc, ?) > 0)"; b.push(q); }
    if (STATUS.includes(st)) { w += " AND e.status = ?"; b.push(st); } if (grp === "none") w += " AND e.grp = ''"; else if (GROUPS[grp]) { w += " AND e.grp = ?"; b.push(grp); }
    const total = (await db.prepare(`SELECT COUNT(*) n FROM ps_entries e WHERE ${w}`).bind(...b).first()).n;
    return J({ total, ps: PS, rows: (await db.prepare(`SELECT e.id, e.name, e.grp, e.status, e.active, e.src, e.updated FROM ps_entries e WHERE ${w} ORDER BY e.name_lc LIMIT ${PS} OFFSET ${pg * PS}`).bind(...b).all()).results });
  }
  if (p.startsWith("entry/") && M === "GET") {
    const id = int(p.slice(6)), e = await db.prepare("SELECT * FROM ps_entries WHERE id = ?").bind(id).first(); if (!e) return err("Tidak ditemukan.", 404);
    return J({ entry: e, names: (await db.prepare("SELECT name, kind, src FROM ps_names WHERE entry_id = ? ORDER BY kind, name").bind(id).all()).results, facts: (await db.prepare("SELECT id, field, value, pending, src, sid, reviewed, updated FROM ps_facts WHERE entry_id = ? ORDER BY field, src").bind(id).all()).results, state: (await db.prepare("SELECT src, ok, msg, t FROM ps_sync_state WHERE entry_id = ?").bind(id).all()).results });
  }
  if (p === "entry" && M === "POST") { // entri manual (nama, kelompok, ringkasan, nama lain, fakta bersumber 'manual')
    const name = clip(body.name, 160); if (!name) return err("Nama wajib diisi.");
    const grp = GROUPS[body.grp] ? body.grp : "", sum = clip(body.summary, 600); let id = int(body.id);
    const url = (v) => { const x = cdcUrl(v, "https://www.cdc.gov/"); return clip(v, 300) && x ? x : ""; };
    if (id) await db.prepare("UPDATE ps_entries SET name = ?, name_lc = ?, grp = ?, summary = ?, dpdx_url = ?, cdc_url = ?, hcp_url = ?, updated = ?, updated_by = ? WHERE id = ?").bind(name, lc(name), grp, sum, url(body.dpdx_url), url(body.cdc_url), url(body.hcp_url), t, u, id).run();
    else id = (await db.prepare("INSERT INTO ps_entries (name, name_lc, grp, summary, dpdx_url, cdc_url, hcp_url, status, src, created, updated, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', 'manual', ?, ?, ?)").bind(name, lc(name), grp, sum, url(body.dpdx_url), url(body.cdc_url), url(body.hcp_url), t, t, u).run()).meta.last_row_id;
    const nm = [{ n: name, k: "disease" }]; for (const [k, v] of [["organism", body.organisms], ["synonym", body.synonyms]]) for (const x of Array.isArray(v) ? v : String(v || "").split(/[|;\n]/)) if (clip(x, 160)) nm.push({ n: x, k });
    await setNames(db, id, nm, "manual");
    if (body.facts && typeof body.facts === "object") { const clr = Object.keys(body.facts).filter((f) => FIELDS[f] && !clip(body.facts[f], 20)); for (const f of clr) await db.prepare("DELETE FROM ps_facts WHERE entry_id = ? AND field = ? AND src = 'manual'").bind(id, f).run(); await saveFacts(db, id, body.facts, "manual", "", "", false); }
    await audit(db, u, body.id ? "entri.ubah" : "entri.buat", "entry", id, name); return J({ id });
  }
  if (p === "entry/active" && M === "POST") { await db.prepare("UPDATE ps_entries SET active = ?, updated = ?, updated_by = ? WHERE id = ?").bind(body.active ? 1 : 0, t, u, int(body.id)).run(); await audit(db, u, body.active ? "entri.aktif" : "entri.nonaktif", "entry", int(body.id), ""); return J({ ok: 1 }); }
  if (p === "entry/del" && M === "POST") {
    const ids = uniq((Array.isArray(body.ids) ? body.ids : []).map((x) => int(x)).filter(Boolean)).slice(0, 20); if (!ids.length) return err("Pilih data terlebih dahulu.");
    for (const id of ids) await db.batch(["ps_names", "ps_facts", "ps_sync_state", "ps_bookmarks", "ps_recent"].map((tb) => db.prepare(`DELETE FROM ${tb} WHERE ${tb === "ps_bookmarks" || tb === "ps_recent" ? "ref" : "entry_id"} = ?`).bind(id)).concat(db.prepare("DELETE FROM ps_entries WHERE id = ?").bind(id)));
    await audit(db, u, "entri.hapus", "entry", 0, ids.join(",")); return J({ n: ids.length });
  }
  if (p === "fact/approve" && M === "POST") {
    const f = await db.prepare("SELECT * FROM ps_facts WHERE entry_id = ? AND field = ? AND src = ?").bind(int(body.entry_id), clip(body.field, 30), clip(body.src, 20)).first(); if (!f || f.pending == null) return err("Tidak ada pembaruan tertunda.", 404);
    if (body.reject) await db.prepare("UPDATE ps_facts SET pending = NULL WHERE id = ?").bind(f.id).run(); else await db.prepare("UPDATE ps_facts SET value = pending, pending = NULL, updated = ? WHERE id = ?").bind(t, f.id).run();
    await audit(db, u, body.reject ? "fakta.tolak" : "fakta.setujui", "entry", f.entry_id, f.field + "/" + f.src); return J({ ok: 1 });
  }
  if (p === "status" && M === "POST") {
    const to = stOf(body.to, ""); if (!to) return err("Status tujuan tidak valid."); let n = 0;
    const ver = ", verified_at = CASE WHEN ? IN ('verified','published') THEN ? ELSE verified_at END";
    if (Array.isArray(body.ids) && body.ids.length) { for (const part of chunk(body.ids.map((x) => int(x)).filter(Boolean).slice(0, 500), 60)) n += (await db.prepare(`UPDATE ps_entries SET status = ?, updated = ?${ver} WHERE id IN (${inList(part.length)})`).bind(to, t, to, t, ...part).run()).meta.changes; }
    else if (body.all) n = (await db.prepare(`UPDATE ps_entries SET status = ?, updated = ?${ver} WHERE status <> ? AND active = 1${body.with_facts ? " AND id IN (SELECT entry_id FROM ps_facts)" : ""}`).bind(to, t, to, t, to).run()).meta.changes;
    else return err("Pilih data atau 'semua' terlebih dahulu.");
    await audit(db, u, "status.massal", "entry", 0, `${n} data → ${to}`); return J({ n });
  }

  // ----- impor daftar A–Z DPDx: ambil (tanpa menulis), lalu klien menyimpan bertahap -----
  if (p === "index/fetch" && M === "POST") {
    const html = await xf("https://www.cdc.gov/dpdx/az.html", HOSTS.cdc); if (!html) return err("Halaman A–Z DPDx tidak ditemukan.", 502);
    const pages = parseAZ(html); if (!pages.length) return err("Tidak ada entri terbaca dari halaman A–Z — struktur halaman CDC mungkin berubah.", 502);
    return J({ pages });
  }
  if (p === "index/save" && M === "POST") {
    const pages = (Array.isArray(body.pages) ? body.pages : []).slice(0, 12).map((x) => ({ slug: clip(x.slug, 60).toLowerCase(), name: clip(x.name, 160), url: cdcUrl(x.url, "https://www.cdc.gov/"), aliases: (Array.isArray(x.aliases) ? x.aliases : []).slice(0, 60) })).filter((x) => /^[a-z0-9_]+$/.test(x.slug) && x.name && x.url);
    if (!pages.length) return err("Tidak ada entri valid.");
    const have = new Set(); for (const r of await byIds(db, (q) => `SELECT slug FROM ps_entries WHERE slug IN (${q})`, pages.map((x) => x.slug))) have.add(r.slug);
    const neu = pages.filter((x) => !have.has(x.slug));
    if (neu.length) await db.batch(multiIns(db, "ps_entries", ["slug", "name", "name_lc", "dpdx_url", "status", "src", "created", "updated", "updated_by"], neu.map((x) => [x.slug, x.name, lc(x.name), x.url, "draft", "cdc_dpdx", t, t, "import"])));
    const ids = new Map(); for (const r of await byIds(db, (q) => `SELECT id, slug FROM ps_entries WHERE slug IN (${q})`, pages.map((x) => x.slug))) ids.set(r.slug, r.id);
    const nm = []; for (const x of pages) { const id = ids.get(x.slug); if (!id) continue; nm.push([id, x.name, lc(x.name), "disease", "cdc_dpdx"]); for (const al of x.aliases) { const n = clip(al && al.n, 160); if (n) nm.push([id, n, lc(n), al.org ? "organism" : "disease", "cdc_dpdx"]); } }
    if (nm.length) await db.batch(multiIns(db, "ps_names", ["entry_id", "name", "name_lc", "kind", "src"], nm));
    if (body.last) await db.prepare("INSERT INTO ps_sync_log (t, u, src, act, ok, n_in, n_up, n_skip, msg) VALUES (?, ?, 'cdc_dpdx', 'impor daftar A-Z', 1, ?, ?, 0, ?)").bind(t, u, int(body.tot_in) + neu.length, int(body.tot_up) + (pages.length - neu.length), "https://www.cdc.gov/dpdx/az.html").run();
    await db.prepare("UPDATE ps_sources SET last_sync = ? WHERE code = 'cdc_dpdx'").bind(t).run();
    return J({ nin: neu.length, nup: pages.length - neu.length });
  }
  // ----- jalur "unduh dari komputer admin": CDC sering menolak (403) server Cloudflare, jadi halaman diunduh di komputer admin lalu dikirim ke sini -----
  if (p === "index/parse" && M === "POST") { // hanya mengurai; tidak menulis
    const pages = parseAZ(String(body.html || "").slice(0, 4e6)); if (!pages.length) return err("Tidak ada entri terbaca dari halaman A–Z — struktur halaman CDC mungkin berubah.", 422);
    return J({ pages });
  }
  if (p === "ingest-plan" && M === "POST") { // daftar (entri × sumber) yang perlu diunduh + URL-nya
    const src = body.src, col = { cdc_dpdx: "dpdx_url", cdc_web: "cdc_url", cdc_hcp: "hcp_url" }[src]; if (!col) return err("Sumber tidak valid.");
    const days = Math.max(1, int(body.days, 30)), now = Date.now(), DAY = 864e5;
    if (!(await db.prepare("SELECT 1 x FROM ps_sources WHERE code = ? AND enabled = 1").bind(src).first())) return J({ items: [] });
    const st = new Map((await db.prepare("SELECT entry_id, t, ok FROM ps_sync_state WHERE src = ?").bind(src).all()).results.map((x) => [x.entry_id, x])), items = [];
    for (const r of (await db.prepare(`SELECT id, name, ${col} AS url FROM ps_entries WHERE active = 1 AND ${col} <> '' ORDER BY name_lc LIMIT 3000`).all()).results) {
      const z = st.get(r.id), url = cdcUrl(r.url, "https://www.cdc.gov/"); if (!url) continue;
      if (!body.force && z && now - z.t < (z.ok === 0 || (z.ok === 2 && src !== "cdc_dpdx") ? DAY : days * DAY)) continue;
      items.push({ id: r.id, name: r.name, url });
    }
    return J({ items });
  }
  if (p === "ingest" && M === "POST") { // html = isi halaman CDC (kosong = halaman 404)
    const src = body.src; if (!["cdc_dpdx", "cdc_web", "cdc_hcp"].includes(src)) return err("Sumber tidak valid.");
    const e = await db.prepare("SELECT * FROM ps_entries WHERE id = ? AND active = 1").bind(int(body.id)).first(); if (!e) return err("Data tidak ditemukan.", 404);
    const html = String(body.html || "").slice(0, 4e6); if (html && html.length < 60) return err("Isi halaman terlalu pendek.", 422);
    return J(await syncOne(db, env, e, src, u, html));
  }
  if (p === "test-source" && M === "POST") {
    const src = body.src; if (!SYNC_ORDER.includes(src)) return J({ ok: false, msg: "Sumber ini tidak punya sinkron langsung." }); const t0 = Date.now();
    try {
      if (src === "ncbi") { const j = JSON.parse((await xf("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=taxonomy&retmode=json&tool=asterion&term=" + encodeURIComponent('"Giardia duodenalis"[Scientific Name]'), HOSTS.ncbi, "application/json")) || "{}"); const id = ((j.esearchresult || {}).idlist || [])[0]; return J({ ok: !!id, ms: Date.now() - t0, msg: id ? "Terhubung. TaxID uji: " + id : "Terjangkau tetapi nama uji tidak ditemukan." }); }
      const html = await xf(src === "cdc_dpdx" ? "https://www.cdc.gov/dpdx/giardiasis/index.html" : "https://www.cdc.gov/giardia/about/index.html", HOSTS.cdc); if (!html) return J({ ok: false, ms: Date.now() - t0, msg: "Halaman uji tidak ditemukan (404)." });
      const r = src === "cdc_dpdx" ? parseDpdx(html, "https://www.cdc.gov/dpdx/giardiasis/index.html") : parseCdcWeb(html, "https://www.cdc.gov/giardia/about/index.html"), got = Object.keys(r.facts);
      return J({ ok: got.length > 0, ms: Date.now() - t0, msg: got.length ? "Terhubung. Bidang terbaca: " + got.join(", ") : "Halaman terjangkau tetapi tidak ada bagian yang dikenali — struktur halaman mungkin berubah." });
    } catch (e) { return J({ ok: false, ms: Date.now() - t0, msg: "Gagal: " + clip(e && e.message, 160) }); }
  }
  // rencana sinkron: (entri × sumber) yang belum pernah/gagal/kedaluwarsa, diurutkan per entri sesuai ketergantungan
  if (p === "sync-plan" && M === "POST") {
    const srcs = SYNC_ORDER.filter((x) => (Array.isArray(body.srcs) ? body.srcs : []).includes(x)); if (!srcs.length) return err("Pilih sumber.");
    const days = Math.max(1, int(body.days, 30)), now = Date.now(), DAY = 864e5, en = new Set((await db.prepare("SELECT code FROM ps_sources WHERE enabled = 1").all()).results.map((x) => x.code));
    const rows = (await db.prepare("SELECT e.id, e.dpdx_url FROM ps_entries e WHERE e.active = 1 ORDER BY e.name_lc LIMIT 3000").all()).results, st = new Map((await db.prepare("SELECT entry_id, src, t, ok FROM ps_sync_state").all()).results.map((x) => [x.entry_id + "|" + x.src, x])), items = [];
    for (const r of rows) for (const s of srcs) { if (!en.has(s) || (s === "cdc_dpdx" && !r.dpdx_url)) continue; const z = st.get(r.id + "|" + s); if (!body.force && z && now - z.t < (z.ok === 0 ? DAY : z.ok === 2 && s !== "cdc_dpdx" ? DAY : days * DAY)) continue; items.push([r.id, s]); }
    return J({ items });
  }
  if (p === "sync-all" && M === "POST") {
    const its = (Array.isArray(body.items) ? body.items : []).slice(0, 2).map((x) => [int(x && x[0]), x && x[1]]).filter((x) => x[0] && SYNC_ORDER.includes(x[1])), out = [];
    for (const [id, src] of its) { const e = await db.prepare("SELECT * FROM ps_entries WHERE id = ? AND active = 1").bind(id).first(); if (e) out.push(await syncOne(db, env, e, src, u)); }
    if (body.last) { const s = uniq((body.srcs || []).filter((x) => SYNC_ORDER.includes(x))), tt = body.tot || {}; try { await db.batch([...s.map((x) => db.prepare("UPDATE ps_sources SET last_sync = ? WHERE code = ?").bind(Date.now(), x)), db.prepare("INSERT INTO ps_sync_log (t, u, src, act, ok, n_in, n_up, n_skip, msg) VALUES (?, ?, ?, 'sinkron semua', ?, 0, ?, ?, ?)").bind(Date.now(), u, s.join("+"), int(tt.fail) ? 0 : 1, int(tt.ok) + out.filter((o) => o.ok === 1).length, int(tt.nf) + int(tt.fail) + out.filter((o) => o.ok !== 1).length, "dari panel admin")]); } catch { /* log tak tercatat */ } }
    return J({ done: out.length, ok: out.filter((o) => o.ok === 1).length, notfound: out.filter((o) => o.ok === 2).length, fail: out.filter((o) => o.ok === 0).length, out });
  }
  return err("Tidak ditemukan.", 404);
}
