// Tes Lab Diagnosis (public/lab.js): kebenaran fisiologis generator, aturan penilaian, kewajaran SVG, dan alur UI (tanpa browser).
import fs from "node:fs"; import vm from "node:vm"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let fails = 0, passes = 0; const ok = (c, m, x) => { if (c) passes++; else { fails++; console.log("FAIL " + m + (x !== undefined ? " -> " + JSON.stringify(x).slice(0, 220) : "")); } };

const store = {}; const handlers = {}; const holder = { innerHTML: "" };
const sb = { window: { scrollTo() {} }, document: { addEventListener(t, f) { handlers[t] = f; }, createElement() { return { style: {} }; }, head: { appendChild() {} }, getElementById(id) { return id === "lab" || id === "hh-out" || id === "hh-chal" ? holder : null; }, querySelector() { return null; } },
  localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } }, confirm: () => true, console, Math, Date, JSON };
vm.createContext(sb); vm.runInContext(fs.readFileSync(path.join(root, "public/lab.js"), "utf8"), sb);
const W = sb.window, C = W.LAB_CORE, U = C._;
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

// ---- EKG ----
for (const dx of U.ECG_DX) {
  const cs = []; for (let s = 1; s <= 40; s++) cs.push(C.ecgGen(dx, s * 7919));
  const hr = cs.map((c) => c.hr), cv = cs.map((c) => c.rrCV);
  if (dx === "nsr") { ok(Math.min(...hr) >= 58 && Math.max(...hr) <= 100, "nsr laju 60-100", [Math.min(...hr), Math.max(...hr)]); ok(Math.max(...cv) < 0.05, "nsr teratur", Math.max(...cv)); }
  if (dx === "tachy") { ok(Math.min(...hr) > 100, "takikardia >100", Math.min(...hr)); ok(Math.max(...cv) < 0.05, "takikardia teratur"); }
  if (dx === "brady") { ok(Math.max(...hr) < 60, "bradikardia <60", Math.max(...hr)); ok(Math.max(...cv) < 0.05, "bradikardia teratur"); }
  if (dx === "af") { ok(Math.min(...cv) > 0.08, "AF tidak teratur", Math.min(...cv)); ok(cs.every((c) => c.p.length === 0), "AF tanpa P"); }
  if (dx === "avb3") { ok(cs.every((c) => c.atrialRate && c.atrialRate > c.hr * 1.6), "AVB3 laju atrium > ventrikel"); ok(Math.max(...hr) < 50, "AVB3 ventrikel lambat", Math.max(...hr)); }
  // ST: rata-rata y pada R+0,12 s dibanding segmen PR (R-0,06 s)
  const st = cs.map((c) => { const v = []; for (const t of c.r) { const i = Math.round((t + 0.12) * c.fs), j = Math.round((t - 0.07) * c.fs); if (i < c.y.length && j > 0) v.push(c.y[i] - c.y[j]); } return mean(v); });
  if (dx === "stemi") ok(Math.min(...st) > 0.2, "STEMI elevasi ST >0,2 mV", Math.min(...st)); else if (dx !== "avb3") ok(Math.max(...st) < 0.12, dx + " ST isoelektrik", Math.max(...st));
  ok(cs.every((c) => c.y.every(Number.isFinite)), dx + " sinyal finite");
}
ok(JSON.stringify(C.ecgGen("af", 5).y) === JSON.stringify(C.ecgGen("af", 5).y), "EKG deterministik per benih");

// ---- Hodgkin–Huxley ----
const rb = C.hhRheobase(50); ok(rb > 2.0 && rb < 2.5, "rheobase 50 ms ≈ 2,2", rb);
ok(C.hhStep(1, 50).spikes.length === 0, "1 µA tanpa AP"); ok(C.hhStep(rb + 0.3, 50).spikes.length >= 1, "di atas ambang → AP");
const a3 = C.hhStep(3, 50), a10 = C.hhStep(10, 50); ok(a3.peak > 30 && a10.peak > 30 && Math.abs(a3.peak - a10.peak) < 12, "semua-atau-tidak: amplitudo ≈ sama", [a3.peak, a10.peak]); ok(a10.spikes.length > a3.spikes.length, "frekuensi naik dgn arus", [a3.spikes.length, a10.spikes.length]);
ok(Math.abs(a10.rest + 65) < 1, "istirahat ≈ −65 mV", a10.rest); ok(C.hhStep(10, 50, 0, 100).spikes.length === 0, "TTX: tanpa AP");
ok(C.hhStep(1.8, 50, 100, 100).spikes.length === 0 && C.hhStep(1.8, 50, 100, 80).spikes.length >= 1, "blok K+ 80% menurunkan ambang");
for (const kp of [100, 90, 80, 70]) ok(C.hhRun({ T: 100, pulses: [], naPct: 100, kPct: kp }).spikes.length === 0, "tanpa stimulus tidak menembak, K=" + kp);
const rf = (gap) => C.hhRun({ T: 100, pulses: [{ t0: 10, dur: 1, I: 20 }, { t0: 10 + gap, dur: 1, I: 20 }], naPct: 100, kPct: 100 }).spikes.length;
ok(rf(3) === 1 && rf(15) === 2, "refrakter: 3 ms →1 AP, 15 ms →2 AP", [rf(3), rf(15)]);

// ---- EEG ----
for (const dx of U.EEG_DX) for (let s = 1; s <= 15; s++) {
  const c = C.eegCase(dx, s * 104729), e = c.erd.map((x) => x.erd), [a, z, b] = e;
  if (dx === "kiri") ok(b >= 40 && b > a + 20 && b > z, "ERD kiri → C4 dominan", e); if (dx === "kanan") ok(a >= 40 && a > b + 20 && a > z, "ERD kanan → C3 dominan", e); if (dx === "kaki") ok(z >= 40 && z > Math.max(a, b) + 15, "ERD kaki → Cz dominan", e);
}
// ---- Retina (ICDR) ----
for (let s = 1; s <= 25; s++) {
  const g0 = C.retinaCase(0, s), g1 = C.retinaCase(1, s), g2 = C.retinaCase(2, s), g3 = C.retinaCase(3, s), g4 = C.retinaCase(4, s);
  ok(!g0.L.ma.length && !g0.L.hem.length && !g0.L.hasNV, "DR0 bersih"); ok(g1.L.ma.length > 0 && !g1.L.hem.length && !g1.L.ex.length && !g1.L.hasNV, "DR1 hanya mikroaneurisma");
  ok(g2.L.hem.length > 0 && Math.max(...g2.L.qHem) <= 20 && !g2.L.beading && !g2.L.hasIRMA && !g2.L.hasNV, "DR2 sedang, belum memenuhi 4-2-1", g2.L.qHem);
  ok(g3.L.qHem.every((n) => n > 20) && g3.L.beading && g3.L.hasIRMA && !g3.L.hasNV && !g3.L.hasPre, "DR3 memenuhi 4-2-1 tanpa neovaskularisasi", g3.L.qHem);
  ok(g4.L.hasNV || g4.L.hasPre, "DR4 ada neovaskularisasi/perdarahan preretina");
}
// ---- opsi & kasus ----
const r = C.rng(1); for (let i = 0; i < 50; i++) { const o = C.makeOptions(r, U.ECG_DX, "af", 4); ok(o.length === 4 && new Set(o).size === 4 && o.includes("af"), "opsi unik & memuat jawaban", o); }
for (const mod of ["ekg", "rontgen", "retina", "eeg"]) for (let i = 0; i < 60; i++) {
  const k = C.newCase(mod);
  ok(k.q.length >= 1 && k.q.every((q) => q.opts.some((o) => o.k === q.ans) && new Set(q.opts.map((o) => o.k)).size === q.opts.length), mod + " kunci jawaban ada di opsi");
  ok(k.name && k.vig, mod + " nama & vinyet terisi");
}
// ---- SVG sehat ----
const svgOk = (s, m) => ok(typeof s === "string" && s.startsWith("<svg") && s.endsWith("</svg>") && !/NaN|undefined|Infinity/.test(s) && (s.match(/<svg/g) || []).length === 1, m);
for (const dx of U.XR_DX) for (const g of [false, true]) svgOk(C.xraySvg(C.xrayCase(dx, 99), g), "xray " + dx + g);
for (let g = 0; g < 5; g++) for (const gd of [false, true]) svgOk(C.retinaSvg(C.retinaCase(g, 7 + g), gd), "retina " + g + gd);
for (const dx of U.ECG_DX) for (const g of [false, true]) svgOk(C.ecgSvg(C.ecgGen(dx, 3), g), "ecg " + dx + g);
const ec = C.eegCase("kiri", 9); svgOk(C.eegSvg(ec), "eeg"); svgOk(C.eegBarsSvg(ec), "eeg bars");
svgOk(C.hhSvg(C.hhStep(10, 50), [{ t0: 10, dur: 50, I: 10 }], true), "hh");

// ---- alur UI ----
let html = W.pLab(["lab"]); ok(html.includes("Lab Diagnosis") && html.includes("href='#/lab/ekg'") && html.includes("href='#/lab/saraf'"), "beranda memuat 5 modul");
html = W.pLab(["lab", "ekg"]); ok(html.includes("lab-opt") && html.includes("Kasus #1"), "halaman EKG memuat kasus & opsi");
const click = (attrs) => handlers.click({ target: { closest: () => ({ getAttribute: (n) => attrs[n] }) } });
const ans = () => holder.innerHTML;
const kase = (() => { const m = /data-k='([^']+)'/.exec(html); return m; })();
// jawab benar: cari opsi 'ok' setelah menjawab; pakai ST lewat jawaban pertama lalu cek konsistensi skor
holder.innerHTML = html; click({ "data-lab": "opt", "data-q": "0", "data-k": kase[1] });
ok(/lab-fb/.test(ans()) && /Kasus berikutnya/.test(ans()), "umpan balik muncul setelah menjawab");
const prog = C.progRef(); ok(prog.ekg.n === 1 && (prog.ekg.ok === 0 || prog.ekg.ok === 1), "skor tercatat", prog.ekg);
click({ "data-lab": "next" }); ok(/Kasus #2/.test(ans()), "kasus berikutnya");
click({ "data-lab": "guide" }); ok(ans().length > 100, "penanda bisa dinyalakan");
for (const m of ["rontgen", "retina", "eeg", "acak"]) { html = W.pLab(["lab", m]); ok(html.includes("lab-opt"), "modul " + m + " tampil"); }
html = W.pLab(["lab", "saraf"]); holder.innerHTML = html; ok(html.includes("Eksperimen 1/5") && html.includes("data-hh='I'"), "modul saraf tampil");
for (let i = 0; i < 5; i++) { click({ "data-lab": "exp-opt", "data-k": "b" }); ok(/Eksperimen berikutnya/.test(ans()), "eksperimen " + (i + 1) + " memberi hasil"); click({ "data-lab": "exp-next" }); }
holder.innerHTML = "<div id='hh-out'></div>"; handlers.input({ target: { getAttribute: () => "I", type: "range", value: "5" } }); ok(/Potensial aksi:/.test(holder.innerHTML), "slider memperbarui plot & bacaan");
// jawaban benar vs salah memengaruhi skor & streak
click({ "data-lab": "reset" }); ok(C.progRef().ekg.n === 0 && C.progRef().streak === 0, "reset skor");
W.pLab(["lab", "ekg"]); holder.innerHTML = ""; let S = C.stateRef();
click({ "data-lab": "opt", "data-q": "0", "data-k": S.kase.q[0].ans });
ok(S.done && S.good && C.progRef().ekg.ok === 1 && C.progRef().streak === 1, "jawaban benar: skor & streak naik", C.progRef());
click({ "data-lab": "next" }); S = C.stateRef(); const wrong = S.kase.q[0].opts.find((o) => o.k !== S.kase.q[0].ans).k;
click({ "data-lab": "opt", "data-q": "0", "data-k": wrong });
ok(S.done && !S.good && C.progRef().ekg.n === 2 && C.progRef().ekg.ok === 1 && C.progRef().streak === 0 && C.progRef().best === 1, "jawaban salah: streak reset, best tetap", C.progRef());
// rontgen dua pertanyaan: poin hanya bila keduanya benar
let two = null; for (let i = 0; i < 80 && !two; i++) { W.pLab(["lab", "rontgen"]); if (C.stateRef().kase.q.length === 2) two = C.stateRef(); }
ok(!!two, "kasus rontgen 2-pertanyaan ditemukan");
if (two) { click({ "data-lab": "opt", "data-q": "0", "data-k": two.kase.q[0].ans }); ok(!two.done, "belum selesai sebelum semua dijawab"); const w2 = two.kase.q[1].opts.find((o) => o.k !== two.kase.q[1].ans).k; click({ "data-lab": "opt", "data-q": "1", "data-k": w2 }); ok(two.done && !two.good, "diagnosis benar tapi sisi salah → tidak dapat poin"); }
// progres tersimpan di localStorage
ok(JSON.parse(store["asterion.lab.v1"]).ekg.n === 2, "progres tersimpan di localStorage");
click({ "data-lab": "reset" }); ok(C.progRef().rontgen.n === 0, "reset akhir");
console.log(fails ? "GAGAL " + fails + " (lulus " + passes + ")" : "ALL PASSED (" + passes + " cek)"); process.exit(fails ? 1 : 0);
