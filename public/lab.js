/* ASTERION — LAB DIAGNOSIS (halaman mahasiswa). Latihan menegakkan diagnosis dari 5 topik: EKG (PTB-XL), rontgen dada (CheXNet),
   retina diabetik, EEG motor imagery (EEGNet) dan simulasi saraf Hodgkin–Huxley.
   SEMUA data dibangkitkan di peramban (sintetis, dengan benih acak) — tanpa D1/KV, tanpa unduhan dataset, tanpa data pasien.
   Skor tersimpan di localStorage perangkat. Inti perhitungan ada di LAB_CORE (diuji di scripts/test-lab.mjs).
   Ini sarana belajar, BUKAN alat diagnosis klinis. */
(function () {
  "use strict";
  var C = {};

  /* ---------- utilitas ---------- */
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function ri(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }
  function rf(r, a, b) { return a + r() * (b - a); }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  function gauss(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function shuffle(r, a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function mean(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return a.length ? s / a.length : 0; }
  function sd(a) { var m = mean(a), s = 0; for (var i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m); return a.length ? Math.sqrt(s / a.length) : 0; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function f1(x) { return (Math.round(x * 10) / 10).toString().replace(".", ","); }
  function newSeed() { return (Math.floor(Math.random() * 4294967295) + 1) >>> 0; }
  var uid = 0;
  function esc(x) { return String(x).replace(/[&<>"']/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]; }); }
  function fx(x) { return Math.round(x * 10) / 10; }
  C.rng = rng; C.shuffle = shuffle;

  /* opsi pilihan ganda: jawaban benar + pengecoh acak, urutan diacak */
  function makeOptions(r, all, correct, n) {
    var others = shuffle(r, all.filter(function (x) { return x !== correct; })).slice(0, n - 1);
    return shuffle(r, others.concat([correct]));
  }
  C.makeOptions = makeOptions;

  /* =====================  1. EKG  ===================== */
  var ECG_FS = 250, ECG_SEC = 6;
  var ECG_DX = ["nsr", "tachy", "brady", "af", "stemi", "avb3"];
  var ECG_NAME = { nsr: "Irama sinus normal", tachy: "Takikardia sinus", brady: "Bradikardia sinus", af: "Fibrilasi atrium", stemi: "Infark miokard dengan elevasi ST (STEMI)", avb3: "Blok AV derajat 3 (komplit)" };

  C.ecgGen = function (dx, seed) {
    var r = rng(seed), fs = ECG_FS, N = fs * ECG_SEC, y = new Array(N), i;
    for (i = 0; i < N; i++) y[i] = 0;
    var rT = [], pT = [];
    function addG(t0, a, s) {
      var i0 = Math.max(0, Math.floor((t0 - 4 * s) * fs)), i1 = Math.min(N - 1, Math.ceil((t0 + 4 * s) * fs));
      for (var k = i0; k <= i1; k++) { var d = (k / fs - t0) / s; y[k] += a * Math.exp(-0.5 * d * d); }
    }
    function qrst(tr, rr, o) {
      o = o || {}; var w = o.wide ? 1.9 : 1, ra = (o.ra || 1) * rf(r, 0.9, 1.15), q = clamp(rr, 0.4, 1.6), tT = 0.16 + 0.12 * Math.sqrt(q / 0.8);
      addG(tr - 0.028 * w, -0.10 * ra, 0.008 * w); addG(tr, ra, 0.010 * w); addG(tr + 0.026 * w, -0.22 * ra, 0.010 * w);
      if (o.st) { addG(tr + 0.10, 0.36, 0.055); addG(tr + tT, 0.50, 0.07); } else addG(tr + tT, o.wide ? -0.20 : 0.28 * rf(r, 0.9, 1.1), o.wide ? 0.07 : 0.05);
    }
    var t0 = 0.25 + r() * 0.3, hr, rr, t, rrs;
    if (dx === "nsr" || dx === "tachy" || dx === "brady" || dx === "stemi") {
      hr = dx === "nsr" ? ri(r, 60, 88) : dx === "tachy" ? ri(r, 108, 142) : dx === "brady" ? ri(r, 38, 54) : ri(r, 68, 96);
      rr = 60 / hr;
      for (t = t0; t < ECG_SEC + 0.6; t += rr * (1 + 0.012 * gauss(r))) {
        qrst(t, rr, { st: dx === "stemi" }); addG(t - 0.17 * Math.min(1, rr / 0.8 + 0.2), dx === "stemi" ? 0.10 : 0.12, 0.022);
        if (t < ECG_SEC) rT.push(t);
      }
    } else if (dx === "af") {
      var mhr = ri(r, 84, 140); rr = 60 / mhr;
      for (t = t0; t < ECG_SEC + 0.6;) { qrst(t, rr, {}); if (t < ECG_SEC) rT.push(t); t += rr * rf(r, 0.5, 1.5); }
      var fw = []; for (i = 0; i < 4; i++) fw.push({ f: rf(r, 4, 8), a: rf(r, 0.02, 0.05), p: r() * 6.283 });
      for (i = 0; i < N; i++) { var s = 0; for (var q = 0; q < fw.length; q++) s += fw[q].a * Math.sin(6.283 * fw[q].f * i / fs + fw[q].p); y[i] += s; }
    } else if (dx === "avb3") {
      var pr = ri(r, 72, 92), vr = ri(r, 32, 42), prr = 60 / pr; rr = 60 / vr;
      for (t = rf(r, 0.05, 0.4); t < ECG_SEC + 0.3; t += prr * (1 + 0.01 * gauss(r))) { addG(t, 0.12, 0.022); if (t < ECG_SEC) pT.push(t); }
      for (t = t0 + 0.2; t < ECG_SEC + 0.8; t += rr * (1 + 0.01 * gauss(r))) { qrst(t, rr, { wide: true, ra: 0.9 }); if (t < ECG_SEC) rT.push(t); }
    }
    var bw = rf(r, 0.02, 0.04), ph = r() * 6.283;
    for (i = 0; i < N; i++) y[i] += bw * Math.sin(6.283 * 0.3 * i / fs + ph) + 0.011 * gauss(r);
    rrs = []; for (i = 1; i < rT.length; i++) rrs.push(rT[i] - rT[i - 1]);
    var m = mean(rrs);
    return { dx: dx, seed: seed, fs: fs, sec: ECG_SEC, y: y, r: rT, p: pT, hr: m ? Math.round(60 / m) : 0, rrCV: m ? sd(rrs) / m : 0, atrialRate: dx === "avb3" && pT.length > 1 ? Math.round(60 / mean(pT.slice(1).map(function (v, k) { return v - pT[k]; }))) : null };
  };

  /* =====================  4. EEG motor imagery  ===================== */
  var EEG_FS = 250, EEG_SEC = 8, EEG_CH = ["C3", "Cz", "C4"];
  var EEG_DX = ["kiri", "kanan", "kaki"];
  var EEG_NAME = { kiri: "Tangan kiri", kanan: "Tangan kanan", kaki: "Kedua kaki" };
  // ERD (turunnya daya ritme mu 8–12 Hz): tangan kiri → C4 (korteks kanan), tangan kanan → C3 (korteks kiri), kaki → Cz (garis tengah)
  C.eegGen = function (dx, seed) {
    var r = rng(seed), fs = EEG_FS, N = fs * EEG_SEC, sig = [], ch, i;
    var depth = { C3: 0, Cz: 0, C4: 0 }, strong = rf(r, 0.55, 0.80), weak = rf(r, 0.0, 0.15);
    if (dx === "kiri") { depth.C4 = strong; depth.C3 = weak; depth.Cz = rf(r, 0.05, 0.25); }
    if (dx === "kanan") { depth.C3 = strong; depth.C4 = weak; depth.Cz = rf(r, 0.05, 0.25); }
    if (dx === "kaki") { depth.Cz = strong; depth.C3 = rf(r, 0.0, 0.2); depth.C4 = rf(r, 0.0, 0.2); }
    EEG_CH.forEach(function (name) {
      var f0 = rf(r, 9.2, 11.2), ph = r() * 6.283, amp = rf(r, 11, 16), ph2 = r() * 6.283, lo = 0, lo2 = 0, x = new Array(N);
      for (i = 0; i < N; i++) {
        var t = i / fs, g = 1;
        if (t > 2.6 && t < 6.4) { var rise = Math.min(1, (t - 2.6) / 0.6), fall = Math.min(1, (6.4 - t) / 0.6); g = 1 - depth[name] * Math.min(rise, fall); }
        var mod = 1 + 0.10 * Math.sin(6.283 * 0.4 * t + ph2);
        lo = 0.97 * lo + 0.9 * gauss(r); lo2 = 0.6 * lo2 + 1.2 * gauss(r);
        x[i] = Math.sqrt(g) * amp * mod * Math.sin(6.283 * f0 * t + ph) + 3.2 * Math.sqrt(g) * Math.sin(6.283 * 21 * t + ph2) + 1.5 * lo + 2.4 * lo2 + 3.0 * gauss(r);
      }
      sig.push(x);
    });
    return { dx: dx, seed: seed, fs: fs, sec: EEG_SEC, ch: EEG_CH, x: sig };
  };
  // Satu-percobaan EEG itu berisik; bangkitkan ulang (benih berurutan) sampai pola ERD cukup jelas, agar soal adil.
  C.eegCase = function (dx, seed) {
    for (var k = 0; k < 40; k++) {
      var c = C.eegGen(dx, seed + k * 7919), e = C.eegErd(c), a = e[0].raw, z = e[1].raw, b = e[2].raw, ok;
      if (dx === "kiri") ok = b >= 40 && b - a >= 25 && b - z >= 15;
      else if (dx === "kanan") ok = a >= 40 && a - b >= 25 && a - z >= 15;
      else ok = z >= 40 && z - Math.max(a, b) >= 20;
      if (ok) { c.erd = e; return c; }
    }
    var f = C.eegGen(dx, seed); f.erd = C.eegErd(f); return f;
  };
  // daya pita (naive DFT berjendela Hann) pada rentang sampel [i0,i1)
  C.bandPower = function (x, fs, lo, hi, i0, i1) {
    var n = i1 - i0, p = 0, df = 0.5, cnt = 0, w = new Array(n), k, i, f;
    for (i = 0; i < n; i++) w[i] = x[i0 + i] * (0.5 - 0.5 * Math.cos(6.283185307 * i / (n - 1)));
    for (f = lo; f <= hi + 1e-9; f += df) { var re = 0, im = 0; for (k = 0; k < n; k++) { var a = 6.283185307 * f * k / fs; re += w[k] * Math.cos(a); im -= w[k] * Math.sin(a); } p += (re * re + im * im) / (n * n); cnt++; }
    return p / cnt;
  };
  C.eegErd = function (c) {
    var fs = c.fs, b0 = 0, b1 = 2 * fs, m0 = Math.round(3.4 * fs), m1 = Math.round(5.6 * fs);
    return c.x.map(function (x, k) { var pb = C.bandPower(x, fs, 8, 12, b0, b1), pm = C.bandPower(x, fs, 8, 12, m0, m1); return { ch: c.ch[k], base: pb, mi: pm, erd: Math.max(0, Math.round((pb - pm) / pb * 100)), raw: (pb - pm) / pb * 100 }; });
  };

  /* =====================  5. Hodgkin–Huxley  ===================== */
  function ex(x) { return Math.exp(x); }
  function an(V) { var u = V + 55; return Math.abs(u) < 1e-7 ? 0.1 : 0.01 * u / (1 - ex(-u / 10)); }
  function bn(V) { return 0.125 * ex(-(V + 65) / 80); }
  function am(V) { var u = V + 40; return Math.abs(u) < 1e-7 ? 1.0 : 0.1 * u / (1 - ex(-u / 10)); }
  function bm(V) { return 4 * ex(-(V + 65) / 18); }
  function ah(V) { return 0.07 * ex(-(V + 65) / 20); }
  function bh(V) { return 1 / (1 + ex(-(V + 35) / 10)); }
  // o: {T (ms), pulses:[{t0,dur,I}], naPct, kPct}; Euler dt = 0.01 ms; keluaran tiap 0,1 ms
  C.hhRun = function (o) {
    var T = o.T || 100, dt = 0.01, gNa = 120 * (o.naPct == null ? 100 : o.naPct) / 100, gK = 36 * (o.kPct == null ? 100 : o.kPct) / 100, gL = 0.3, ENa = 50, EK = -77, EL = -54.387, Cm = 1;
    var V = -65, m = am(V) / (am(V) + bm(V)), h = ah(V) / (ah(V) + bh(V)), n = an(V) / (an(V) + bn(V));
    for (var z = 0; z < 20000; z++) { // 200 ms tanpa stimulus: mulai dari keadaan istirahat yang sesuai konduktansi yang dipilih
      var zNa = gNa * m * m * m * h * (V - ENa), zK = gK * n * n * n * n * (V - EK), zL = gL * (V - EL);
      m += dt * (am(V) * (1 - m) - bm(V) * m); h += dt * (ah(V) * (1 - h) - bh(V) * h); n += dt * (an(V) * (1 - n) - bn(V) * n); V += dt * (-zNa - zK - zL) / Cm;
    }
    var steps = Math.round(T / dt), out = { t: [], V: [], m: [], h: [], n: [], spikes: [], peak: V, rest: V }, last = -1e9, prev = V;
    for (var s = 0; s <= steps; s++) {
      var t = s * dt, I = 0;
      for (var p = 0; p < o.pulses.length; p++) if (t >= o.pulses[p].t0 && t < o.pulses[p].t0 + o.pulses[p].dur) I += o.pulses[p].I;
      if (s % 10 === 0) { out.t.push(t); out.V.push(V); out.m.push(m); out.h.push(h); out.n.push(n); }
      if (V > out.peak) out.peak = V;
      if (prev < 0 && V >= 0 && t - last > 2) { out.spikes.push(t); last = t; }
      prev = V;
      var iNa = gNa * m * m * m * h * (V - ENa), iK = gK * n * n * n * n * (V - EK), iL = gL * (V - EL);
      var dV = (I - iNa - iK - iL) / Cm;
      m += dt * (am(V) * (1 - m) - bm(V) * m); h += dt * (ah(V) * (1 - h) - bh(V) * h); n += dt * (an(V) * (1 - n) - bn(V) * n); V += dt * dV;
    }
    return out;
  };
  C.hhStep = function (I, dur, naPct, kPct) { return C.hhRun({ T: 100, pulses: [{ t0: 10, dur: dur, I: I }], naPct: naPct, kPct: kPct }); };
  C.hhRheobase = function (dur) { var lo = 0, hi = 20; for (var k = 0; k < 14; k++) { var mid = (lo + hi) / 2; if (C.hhStep(mid, dur).spikes.length) hi = mid; else lo = mid; } return hi; };

  window.LAB_CORE = C;
  C._ = { ECG_DX: ECG_DX, ECG_NAME: ECG_NAME, EEG_DX: EEG_DX, EEG_NAME: EEG_NAME, pick: pick, ri: ri, rf: rf, f1: f1, clamp: clamp, mean: mean, newSeed: newSeed, gauss: gauss, ECG_FS: ECG_FS };

  /* =====================  2. Rontgen dada (skematik)  ===================== */
  var XR_DX = ["nrm", "pna", "eff", "ptx", "cmg", "nod"];
  var XR_NAME = { nrm: "Foto dada normal", pna: "Pneumonia (konsolidasi)", eff: "Efusi pleura", ptx: "Pneumotoraks", cmg: "Kardiomegali", nod: "Nodul paru soliter" };
  C.xrayCase = function (dx, seed) {
    var r = rng(seed), ctr = dx === "cmg" ? rf(r, 0.56, 0.68) : rf(r, 0.40, 0.48);
    return { dx: dx, seed: seed, side: r() < 0.5 ? "R" : "L", zone: pick(r, ["atas", "tengah", "bawah"]), yt: ri(r, 225, 268), ctr: Math.round(ctr * 100) / 100, nod: { x: ri(r, 88, 158), y: ri(r, 112, 290), r: ri(r, 13, 19) }, mk: ri(r, 1, 99999) };
  };
  var ZONE_Y = { atas: 118, tengah: 212, bawah: 296 };
  function lungD(b) { return "M190,62 C150,38 88,56 68,128 C54,196 58,280 72," + (b + 22) + " C100," + (b + 2) + " 140," + (b - 10) + " 192," + (b + 8) + " L192,90 Z"; }
  C.xraySvg = function (c, guide) {
    var s0 = "", id = "xr" + (++uid), r = rng(c.mk), bR = 345, bL = 360, w = c.ctr * 268, hx = 200 + 0.17 * w, hy = c.ctr > 0.5 ? 278 : 292, rx = w / 2, ry = 0.55 * w, i, s = "";
    var bS = c.side === "R" ? bR : bL, tr = function (side) { return side === "R" ? "" : " transform='translate(400,0) scale(-1,1)'"; };
    s += "<svg viewBox='0 0 400 440' xmlns='http://www.w3.org/2000/svg' role='img' aria-label='Ilustrasi skematik foto dada PA' style='width:100%;height:auto;display:block;background:#07080a'>";
    s += "<defs><linearGradient id='" + id + "l' x1='0' x2='1'><stop offset='0' stop-color='#0a0c0e'/><stop offset='1' stop-color='#171a1e'/></linearGradient>" +
      "<radialGradient id='" + id + "c'><stop offset='0' stop-color='#fff' stop-opacity='.88'/><stop offset='.65' stop-color='#e9edf2' stop-opacity='.6'/><stop offset='1' stop-color='#e9edf2' stop-opacity='0'/></radialGradient>" +
      "<filter id='" + id + "b'><feGaussianBlur stdDeviation='2.2'/></filter><filter id='" + id + "s'><feGaussianBlur stdDeviation='1'/></filter>";
    s0 = "<clipPath id='" + id + "k'><path d='" + lungD(bS) + "'/></clipPath><linearGradient id='" + id + "e' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#e2e6ec' stop-opacity='.55'/><stop offset='1' stop-color='#eef1f5' stop-opacity='.88'/></linearGradient>";
    var ptxPath = "M142,66 C100,92 86,170 92,260 C94,300 100,330 108," + (bS + 8);
    if (c.dx === "ptx") s += "<clipPath id='" + id + "m'><path d='" + ptxPath + " L192," + (bS + 8) + " L192,90 C170,60 150,56 142,66 Z'/></clipPath>";
    s += s0 + "</defs><rect width='400' height='440' fill='#07080a'/><rect x='34' y='18' width='332' height='410' rx='70' fill='#1c2026'/>";
    ["R", "L"].forEach(function (sd) {
      var b = sd === "R" ? bR : bL, g = "<g" + tr(sd) + ">";
      g += "<path d='" + lungD(b) + "' fill='url(#" + id + "l)'/>";
      var mk = rng(c.mk + (sd === "R" ? 1 : 2)), lines = "";
      for (var k = 0; k < 11; k++) { var a = -1.1 + k * 0.22, len = 55 + mk() * 80, x2 = 168 - Math.cos(a) * len * 0.9, y2 = 205 + Math.sin(a) * len * 1.25; lines += "<path d='M168,205 Q" + fx((168 + x2) / 2 + mk() * 8) + "," + fx((205 + y2) / 2 + mk() * 8) + " " + fx(x2) + "," + fx(y2) + "' stroke='rgba(190,196,204,.17)' stroke-width='" + fx(1.4 + mk() * 1.8) + "' fill='none'/>"; }
      g += (c.dx === "ptx" && sd === c.side) ? "<g clip-path='url(#" + id + "m)'>" + lines + "</g>" : lines;
      g += "</g>"; s += g;
    });
    // patologi (koordinat paru kanan-gambar-kiri; dicerminkan bila sisi L)
    var P = "<g" + tr(c.side) + ">", g = null;
    if (c.dx === "pna") {
      var cy = ZONE_Y[c.zone], cx = c.zone === "tengah" ? 104 : 112;
      P += "<g clip-path='url(#" + id + "k)'><ellipse cx='" + cx + "' cy='" + cy + "' rx='50' ry='42' fill='url(#" + id + "c)' filter='url(#" + id + "b)'/>";
      for (i = 0; i < 5; i++) P += "<ellipse cx='" + fx(cx + (r() - 0.5) * 70) + "' cy='" + fx(cy + (r() - 0.5) * 60) + "' rx='" + fx(9 + r() * 10) + "' ry='" + fx(8 + r() * 9) + "' fill='rgba(235,238,243,.45)' filter='url(#" + id + "b)'/>";
      for (i = 0; i < 3; i++) P += "<path d='M" + (cx - 30 + i * 6) + "," + (cy - 14 + i * 16) + " q18,-6 34," + fx(4 + i * 2) + "' stroke='#090a0c' stroke-width='2.4' fill='none' opacity='.85'/>";
      P += "</g>"; g = { cx: cx, cy: cy, r: 62 };
    } else if (c.dx === "eff") {
      var yt = c.yt;
      P += "<g clip-path='url(#" + id + "k)'><path d='M40," + yt + " C86," + (yt + 24) + " 150," + (yt + 46) + " 200," + (yt + 54) + " L200,440 L40,440 Z' fill='url(#" + id + "e)'/>";
      P += "<path d='M40," + yt + " C86," + (yt + 24) + " 150," + (yt + 46) + " 200," + (yt + 54) + "' stroke='rgba(255,255,255,.6)' stroke-width='1.8' fill='none'/></g>";
      g = { cx: 112, cy: yt + 55, r: 68 };
    } else if (c.dx === "ptx") {
      P += "<g clip-path='url(#" + id + "k)'><path d='" + ptxPath + " L40,440 L40,40 L142,40 Z' fill='#020203'/>";
      P += "<path d='" + ptxPath + " L200,440 L200,40 L142,40 Z' fill='rgba(215,220,226,.15)'/></g>";
      P += "<path d='" + ptxPath + "' stroke='rgba(236,239,243,.85)' stroke-width='1.6' fill='none'/>";
      g = { cx: 98, cy: 200, r: 78 };
    } else if (c.dx === "nod") {
      P += "<circle cx='" + c.nod.x + "' cy='" + c.nod.y + "' r='" + c.nod.r + "' fill='url(#" + id + "c)' filter='url(#" + id + "s)'/>";
      g = { cx: c.nod.x, cy: c.nod.y, r: c.nod.r + 16 };
    }
    P += "</g>"; s += P;
    // tulang & mediastinum
    for (i = 0; i < 9; i++) { var y = 78 + i * 31; var rib = "<path d='M196," + y + " C142," + (y - 20) + " 92," + (y - 10) + " 52," + (y + 32 + i * 5) + "' stroke='rgba(215,220,226,.26)' stroke-width='5' fill='none' stroke-linecap='round'/>"; s += rib + "<g transform='translate(400,0) scale(-1,1)'>" + rib + "</g>"; }
    var clav = "<path d='M58,80 C118,64 168,70 196,86' stroke='rgba(228,232,238,.5)' stroke-width='7' fill='none' stroke-linecap='round'/>"; s += clav + "<g transform='translate(400,0) scale(-1,1)'>" + clav + "</g>";
    s += "<rect x='189' y='36' width='22' height='390' fill='rgba(200,205,212,.2)'/><rect x='196' y='36' width='8' height='115' fill='#040506'/>";
    s += "<circle cx='216' cy='128' r='15' fill='rgba(210,215,222,.34)' filter='url(#" + id + "s)'/><rect x='190' y='150' width='34' height='60' fill='rgba(205,210,218,.2)'/>";
    s += "<ellipse cx='" + fx(hx) + "' cy='" + hy + "' rx='" + fx(rx) + "' ry='" + fx(ry) + "' transform='rotate(-16 " + fx(hx) + " " + hy + ")' fill='rgba(206,211,219,.5)' filter='url(#" + id + "s)'/>";
    s += "<circle cx='292' cy='394' r='15' fill='#06070a'/><text x='22' y='52' fill='#e5e7eb' font-size='24' font-weight='700' font-family='Inter,sans-serif'>R</text><text x='378' y='52' fill='#9ca3af' font-size='24' font-weight='700' font-family='Inter,sans-serif' text-anchor='end'>L</text>";
    s += "<text x='378' y='430' fill='#6b7280' font-size='13' font-family='Inter,sans-serif' text-anchor='end'>PA tegak · skematik/sintetis</text>";
    if (guide) {
      if (c.dx === "cmg" || c.dx === "nrm") {
        var xl = fx(hx - rx * 0.97), xr = fx(hx + rx * 0.97);
        s += "<g stroke='#fbbf24' stroke-width='2' fill='none'><path d='M" + xl + ",250 V232 M" + xr + ",250 V232 M" + xl + ",240 H" + xr + "'/><path d='M66,408 V396 M334,408 V396 M66,402 H334'/></g><text x='" + fx(hx) + "' y='226' fill='#fbbf24' font-size='14' font-weight='700' text-anchor='middle' font-family='Inter,sans-serif'>jantung</text><text x='200' y='392' fill='#fbbf24' font-size='14' font-weight='700' text-anchor='middle' font-family='Inter,sans-serif'>toraks · CTR ≈ " + String(c.ctr).replace(".", ",") + "</text>";
      } else if (g) {
        var gx = c.side === "R" ? g.cx : 400 - g.cx;
        s += "<circle cx='" + fx(gx) + "' cy='" + fx(g.cy) + "' r='" + g.r + "' fill='none' stroke='#fbbf24' stroke-width='2.4' stroke-dasharray='7 5'/>";
      }
    }
    return s + "</svg>";
  };

  /* =====================  3. Retina diabetik (skematik)  ===================== */
  var DR_NAME = ["Tanpa retinopati diabetik", "NPDR ringan", "NPDR sedang", "NPDR berat", "Retinopati diabetik proliferatif (PDR)"];
  var VES = { ST: [[258, 188], [215, 120], [140, 95], [70, 140]], IT: [[258, 204], [215, 275], [140, 305], [70, 262]], SN: [[290, 186], [318, 140], [340, 120], [352, 96]], IN: [[290, 208], [320, 255], [340, 280], [354, 310]] };
  function bez(P, t) { var u = 1 - t; return [u * u * u * P[0][0] + 3 * u * u * t * P[1][0] + 3 * u * t * t * P[2][0] + t * t * t * P[3][0], u * u * u * P[0][1] + 3 * u * u * t * P[1][1] + 3 * u * t * t * P[2][1] + t * t * t * P[3][1]]; }
  function quad(x, y) { return y < 200 ? (x < 200 ? 0 : 1) : (x < 200 ? 3 : 2); } // 0 sup-temporal, 1 sup-nasal, 2 inf-nasal, 3 inf-temporal
  function vpath(P, dx, dy) { return "M" + (P[0][0] + dx) + "," + (P[0][1] + dy) + " C" + (P[1][0] + dx) + "," + (P[1][1] + dy) + " " + (P[2][0] + dx) + "," + (P[2][1] + dy) + " " + (P[3][0] + dx) + "," + (P[3][1] + dy); }
  C.retinaCase = function (grade, seed) {
    var r = rng(seed), L = { ma: [], hem: [], ex: [], cws: [], irma: [], nv: [], preret: null, beadVeins: [], qHem: [0, 0, 0, 0] };
    function spot(minR, maxR) { for (var k = 0; k < 60; k++) { var a = r() * 6.283, d = minR + Math.sqrt(r()) * (maxR - minR), x = 200 + Math.cos(a) * d, y = 200 + Math.sin(a) * d; if (Math.hypot(x - 272, y - 196) > 44) return [x, y]; } return [150, 150]; }
    function spotQ(q) { for (var k = 0; k < 200; k++) { var p = spot(20, 160); if (quad(p[0], p[1]) === q) return p; } return spot(20, 160); }
    function addHem(n, rmin, rmax, q) { for (var k = 0; k < n; k++) { var p = q == null ? spot(20, 160) : spotQ(q); L.hem.push({ x: p[0], y: p[1], r: rf(r, rmin, rmax) }); L.qHem[quad(p[0], p[1])]++; } }
    function addEx(n) { for (var k = 0; k < n; k++) { var p = spot(25, 120); L.ex.push({ x: p[0], y: p[1], s: rf(r, 2.5, 6.5), a: r() * 3 }); } }
    function addCws(n) { for (var k = 0; k < n; k++) { var p = spot(35, 130); L.cws.push({ x: p[0], y: p[1], rx: rf(r, 7, 13), ry: rf(r, 4, 7), a: ri(r, 0, 170) }); } }
    function addMa(n) { for (var k = 0; k < n; k++) { var p = spot(15, 150); L.ma.push({ x: p[0], y: p[1] }); } }
    if (grade === 1) addMa(ri(r, 3, 8));
    if (grade === 2) { addMa(ri(r, 12, 25)); addHem(ri(r, 6, 16), 3, 5.5); addEx(ri(r, 3, 10)); addCws(ri(r, 0, 3)); }
    if (grade === 3) { addMa(ri(r, 14, 25)); for (var q = 0; q < 4; q++) addHem(ri(r, 22, 28), 3, 6, q); addEx(ri(r, 8, 14)); addCws(ri(r, 3, 6)); L.beadVeins = ["ST", "IT"].concat(r() < 0.5 ? ["SN"] : []); var ni = ri(r, 2, 4); for (var m = 0; m < ni; m++) { var p0 = spot(60, 140), pts = []; for (var z = 0; z < 8; z++) pts.push([p0[0] + z * 4 + (z % 2 ? 4 : -4) * (1 + r()), p0[1] + z * 3 + gauss(r) * 2]); L.irma.push(pts); } }
    if (grade === 4) {
      addMa(ri(r, 8, 15)); addHem(ri(r, 10, 26), 3, 6); addEx(ri(r, 4, 9)); addCws(ri(r, 1, 3));
      var nvd = r() < 0.75, nve = !nvd || r() < 0.5, pre = r() < 0.6 || (!nvd && !nve);
      if (nvd) for (var d = 0; d < 7; d++) { var a = d / 7 * 6.283 + r() * 0.4, len = rf(r, 26, 46), pts2 = [[272 + Math.cos(a) * 26, 196 + Math.sin(a) * 26]]; for (var u = 1; u <= 4; u++) pts2.push([272 + Math.cos(a + gauss(r) * 0.25 * u) * (26 + len * u / 4), 196 + Math.sin(a + gauss(r) * 0.25 * u) * (26 + len * u / 4)]); L.nv.push({ k: "NVD", pts: pts2 }); }
      if (nve) { var pn = spot(70, 130); for (var e = 0; e < 5; e++) { var pts3 = [[pn[0], pn[1]]]; for (var u2 = 1; u2 <= 4; u2++) pts3.push([pn[0] + Math.cos(e * 1.3) * u2 * 7 + gauss(r) * 3, pn[1] + Math.sin(e * 1.3) * u2 * 7 + gauss(r) * 3]); L.nv.push({ k: "NVE", pts: pts3 }); } }
      if (pre) L.preret = { x: rf(r, 150, 225), y: rf(r, 255, 285), w: rf(r, 34, 50), h: rf(r, 24, 36) };
    }
    L.hasNV = L.nv.length > 0; L.hasPre = !!L.preret; L.beading = L.beadVeins.length >= 2; L.hasIRMA = L.irma.length > 0;
    L.ctx = { grade: grade, seed: seed };
    return { grade: grade, seed: seed, L: L };
  };
  C.retinaSvg = function (c, guide) {
    var L = c.L, id = "rt" + (++uid), s = "", i;
    s += "<svg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg' role='img' aria-label='Ilustrasi skematik fundus mata' style='width:100%;height:auto;display:block;background:#050505'>";
    s += "<defs><radialGradient id='" + id + "f' cx='.5' cy='.5' r='.5'><stop offset='0' stop-color='#f08a45'/><stop offset='.7' stop-color='#d9632b'/><stop offset='1' stop-color='#7a2a12'/></radialGradient>" +
      "<radialGradient id='" + id + "d'><stop offset='0' stop-color='#fff3c4'/><stop offset='.6' stop-color='#f6d98a'/><stop offset='1' stop-color='#e8a95a' stop-opacity='.2'/></radialGradient>" +
      "<radialGradient id='" + id + "m'><stop offset='0' stop-color='#8c3412' stop-opacity='.75'/><stop offset='1' stop-color='#8c3412' stop-opacity='0'/></radialGradient>" +
      "<filter id='" + id + "b'><feGaussianBlur stdDeviation='1.6'/></filter><clipPath id='" + id + "c'><circle cx='200' cy='200' r='190'/></clipPath></defs>";
    s += "<circle cx='200' cy='200' r='190' fill='url(#" + id + "f)'/><g clip-path='url(#" + id + "c)'>";
    s += "<circle cx='138' cy='204' r='34' fill='url(#" + id + "m)'/>";
    ["ST", "IT", "SN", "IN"].forEach(function (k) { s += "<path d='" + vpath(VES[k], 3, 4) + "' stroke='#7e1d12' stroke-width='6' fill='none' stroke-linecap='round'/><path d='" + vpath(VES[k], 0, -1) + "' stroke='#c93a1f' stroke-width='3.4' fill='none' stroke-linecap='round'/>"; });
    s += "<path d='M200,120 C170,140 150,170 140,198 M200,288 C170,268 150,240 140,212' stroke='#a8321c' stroke-width='1.8' fill='none'/>";
    L.beadVeins.forEach(function (k) { s += "<path d='" + vpath(VES[k], 3, 4) + "' stroke='#4a0d08' stroke-width='9' fill='none' stroke-dasharray='1 12' stroke-linecap='round'/>"; });
    L.irma.forEach(function (p) { s += "<polyline points='" + p.map(function (q) { return fx(q[0]) + "," + fx(q[1]); }).join(" ") + "' stroke='#a3160f' stroke-width='1.7' fill='none'/>"; });
    L.cws.forEach(function (o) { s += "<ellipse cx='" + fx(o.x) + "' cy='" + fx(o.y) + "' rx='" + fx(o.rx) + "' ry='" + fx(o.ry) + "' transform='rotate(" + o.a + " " + fx(o.x) + " " + fx(o.y) + ")' fill='#f7f1e2' opacity='.85' filter='url(#" + id + "b)'/>"; });
    L.ex.forEach(function (o) { s += "<path d='M" + fx(o.x) + "," + fx(o.y - o.s) + " l" + fx(o.s) + "," + fx(o.s * 0.6) + " l" + fx(-o.s * 0.4) + "," + fx(o.s) + " l" + fx(-o.s) + "," + fx(-o.s * 0.3) + " Z' fill='#f4d44a' opacity='.92'/>"; });
    L.hem.forEach(function (o) { s += "<circle cx='" + fx(o.x) + "' cy='" + fx(o.y) + "' r='" + fx(o.r) + "' fill='#6e0b0b' opacity='.9'/>"; });
    L.ma.forEach(function (o) { s += "<circle cx='" + fx(o.x) + "' cy='" + fx(o.y) + "' r='1.9' fill='#b3121a'/>"; });
    L.nv.forEach(function (o) { s += "<polyline points='" + o.pts.map(function (q) { return fx(q[0]) + "," + fx(q[1]); }).join(" ") + "' stroke='#ff2a2a' stroke-width='1.3' fill='none'/>"; });
    if (L.preret) { var pr = L.preret; s += "<path d='M" + fx(pr.x - pr.w) + "," + fx(pr.y) + " A" + fx(pr.w) + "," + fx(pr.h) + " 0 0 0 " + fx(pr.x + pr.w) + "," + fx(pr.y) + " Z' fill='#4a0707'/><line x1='" + fx(pr.x - pr.w) + "' y1='" + fx(pr.y) + "' x2='" + fx(pr.x + pr.w) + "' y2='" + fx(pr.y) + "' stroke='#c9514a' stroke-width='1.2'/>"; }
    s += "<circle cx='272' cy='196' r='27' fill='url(#" + id + "d)'/><circle cx='272' cy='196' r='11' fill='#fff7d6' opacity='.85'/></g>";
    s += "<circle cx='200' cy='200' r='190' fill='none' stroke='#000' stroke-width='14' opacity='.55'/><text x='388' y='392' fill='#6b7280' font-size='13' text-anchor='end' font-family='Inter,sans-serif'>Fundus mata kanan · skematik/sintetis</text>";
    if (guide) {
      var mark = function (x, y, r2, t) { return "<circle cx='" + fx(x) + "' cy='" + fx(y) + "' r='" + fx(r2) + "' fill='none' stroke='#38bdf8' stroke-width='2.4' stroke-dasharray='7 5'/><text x='" + fx(x) + "' y='" + fx(y - r2 - 5) + "' fill='#38bdf8' font-size='14' font-weight='700' text-anchor='middle' font-family='Inter,sans-serif'>" + t + "</text>"; };
      if (L.hasNV && L.nv.some(function (o) { return o.k === "NVD"; })) s += mark(272, 196, 62, "NVD");
      var nve = L.nv.filter(function (o) { return o.k === "NVE"; })[0]; if (nve) s += mark(nve.pts[0][0] + 10, nve.pts[0][1] + 8, 34, "NVE");
      if (L.preret) s += mark(L.preret.x, L.preret.y + 10, L.preret.w + 14, "perdarahan preretina");
      if (L.beading) s += mark(150, 112, 34, "venous beading");
      if (L.hasIRMA) { var ip = L.irma[0][3]; s += mark(ip[0], ip[1], 30, "IRMA"); }
    }
    return s + "</svg>";
  };
  C.retinaFindings = function (c) {
    var L = c.L, q = L.qHem, t = [];
    if (c.grade === 0) return ["Tidak tampak mikroaneurisma, perdarahan, eksudat, maupun pembuluh baru."];
    if (L.ma.length) t.push("Mikroaneurisma (titik merah kecil): ±" + L.ma.length);
    if (L.hem.length) t.push("Perdarahan intraretina (dot/blot): ±" + L.hem.length + (c.grade === 3 ? " (per kuadran: " + q.join(" / ") + " — semua >20)" : ""));
    if (L.ex.length) t.push("Eksudat keras (kuning): ±" + L.ex.length);
    if (L.cws.length) t.push("Cotton-wool spots (putih lembut): ±" + L.cws.length);
    if (L.beading) t.push("Venous beading pada ≥2 kuadran");
    if (L.hasIRMA) t.push("IRMA (pembuluh abnormal intraretina) tampak");
    if (L.hasNV) t.push("Neovaskularisasi (" + (L.nv.some(function (o) { return o.k === "NVD"; }) ? "NVD di diskus optikus" : "") + (L.nv.some(function (o) { return o.k === "NVD"; }) && L.nv.some(function (o) { return o.k === "NVE"; }) ? " + " : "") + (L.nv.some(function (o) { return o.k === "NVE"; }) ? "NVE di tempat lain" : "") + ")");
    if (L.hasPre) t.push("Perdarahan preretina berbentuk perahu dengan batas datar (tanda khas)");
    return t;
  };
  C._.XR_DX = XR_DX; C._.XR_NAME = XR_NAME; C._.DR_NAME = DR_NAME;

  /* =====================  gambar EKG / EEG / HH  ===================== */
  C.ecgSvg = function (c, guide) {
    var id = "ek" + (++uid), y0 = 118, k = 40, i, pts = [], s;
    for (i = 0; i < c.y.length; i++) pts.push(fx(i / c.fs * 100) + "," + fx(y0 - c.y[i] * k));
    s = "<svg viewBox='0 0 600 200' xmlns='http://www.w3.org/2000/svg' role='img' aria-label='Ilustrasi EKG sintetis sadapan II, 6 detik' style='width:100%;height:auto;display:block;background:#fff6f6'>" +
      "<defs><pattern id='" + id + "a' width='4' height='4' patternUnits='userSpaceOnUse'><path d='M4,0V4H0' stroke='#f3cccc' stroke-width='.6' fill='none'/></pattern><pattern id='" + id + "b' width='20' height='20' patternUnits='userSpaceOnUse'><path d='M20,0V20H0' stroke='#e39a9a' stroke-width='1' fill='none'/></pattern></defs>" +
      "<rect width='600' height='200' fill='url(#" + id + "a)'/><rect width='600' height='200' fill='url(#" + id + "b)'/>" +
      "<polyline points='" + pts.join(" ") + "' fill='none' stroke='#111' stroke-width='1.5' stroke-linejoin='round'/>";
    if (guide) {
      for (i = 0; i < c.r.length; i++) {
        var x = c.r[i] * 100;
        s += "<path d='M" + fx(x - 4) + ",54 L" + fx(x + 4) + ",54 L" + fx(x) + ",62 Z' fill='#d97706'/>";
        if (i) s += "<text x='" + fx((x + c.r[i - 1] * 100) / 2) + "' y='46' font-size='13' fill='#7c2d12' text-anchor='middle' font-family='Inter,sans-serif' font-weight='700'>" + f1(c.r[i] - c.r[i - 1]) + " s</text>";
      }
      for (i = 0; i < c.p.length; i++) { var px = c.p[i] * 100; s += "<path d='M" + fx(px - 4) + ",176 L" + fx(px + 4) + ",176 L" + fx(px) + ",168 Z' fill='#2563eb'/><text x='" + fx(px) + "' y='188' font-size='13' fill='#1d4ed8' text-anchor='middle' font-family='Inter,sans-serif' font-weight='700'>P</text>"; }
    }
    return s + "<text x='594' y='11' font-size='11' fill='#a14' text-anchor='end' font-family='Inter,sans-serif'>25 mm/s · 10 mm/mV · sadapan II · sintetis</text></svg>";
  };
  C.eegSvg = function (c) {
    var W = 640, H = 300, x0 = 50, pw = 580, ppS = pw / c.sec, i, s;
    s = "<svg viewBox='0 0 640 300' xmlns='http://www.w3.org/2000/svg' role='img' aria-label='Ilustrasi EEG sintetis tiga kanal' style='width:100%;height:auto;display:block;background:#0f1420'>";
    s += "<rect x='" + fx(x0 + 3 * ppS) + "' y='22' width='" + fx(3 * ppS) + "' height='238' fill='rgba(245,192,74,.10)'/>";
    s += "<line x1='" + fx(x0 + 2 * ppS) + "' y1='22' x2='" + fx(x0 + 2 * ppS) + "' y2='262' stroke='#f5c04a' stroke-dasharray='5 4'/><text x='" + fx(x0 + 2 * ppS + 4) + "' y='17' fill='#f5c04a' font-size='13' font-family='Inter,sans-serif'>tanda</text>";
    s += "<text x='" + fx(x0 + 4.5 * ppS) + "' y='17' fill='#f5c04a' font-size='13' text-anchor='middle' font-family='Inter,sans-serif'>membayangkan gerakan</text><text x='" + fx(x0 + 1 * ppS) + "' y='17' fill='#94a3b8' font-size='13' text-anchor='middle' font-family='Inter,sans-serif'>istirahat</text>";
    c.x.forEach(function (x, ch) {
      var cy = 64 + ch * 80, pts = [];
      for (i = 0; i < x.length; i += 2) pts.push(fx(x0 + i / c.fs * ppS) + "," + fx(cy - clamp(x[i] * 1.25, -36, 36)));
      s += "<line x1='" + x0 + "' y1='" + cy + "' x2='" + (x0 + pw) + "' y2='" + cy + "' stroke='#1e293b'/><polyline points='" + pts.join(" ") + "' fill='none' stroke='#7dd3fc' stroke-width='1.1'/><text x='8' y='" + (cy + 4) + "' fill='#e2e8f0' font-size='15' font-weight='700' font-family='Inter,sans-serif'>" + c.ch[ch] + "</text>";
    });
    for (i = 0; i <= c.sec; i++) s += "<line x1='" + fx(x0 + i * ppS) + "' y1='262' x2='" + fx(x0 + i * ppS) + "' y2='267' stroke='#64748b'/><text x='" + fx(x0 + i * ppS) + "' y='280' fill='#94a3b8' font-size='13' text-anchor='middle' font-family='Inter,sans-serif'>" + i + "</text>";
    return s + "<text x='632' y='294' fill='#64748b' font-size='11' text-anchor='end' font-family='Inter,sans-serif'>detik · C3 = korteks motorik kiri, C4 = kanan, Cz = garis tengah · sintetis</text></svg>";
  };
  C.eegBarsSvg = function (c) {
    var s = "<svg viewBox='0 0 640 150' xmlns='http://www.w3.org/2000/svg' role='img' aria-label='Penurunan daya ritme mu per kanal' style='width:100%;height:auto;display:block;background:#0f1420'><text x='12' y='20' fill='#e2e8f0' font-size='14' font-weight='700' font-family='Inter,sans-serif'>Penurunan daya ritme mu (8–12 Hz): saat membayangkan vs istirahat</text>";
    c.erd.forEach(function (e, k) { var y = 36 + k * 34, w = Math.min(100, e.erd) * 4.6, big = e.erd === Math.max.apply(null, c.erd.map(function (z) { return z.erd; })); s += "<text x='12' y='" + (y + 16) + "' fill='#e2e8f0' font-size='15' font-weight='700' font-family='Inter,sans-serif'>" + e.ch + "</text><rect x='50' y='" + y + "' width='460' height='22' rx='5' fill='#1e293b'/><rect x='50' y='" + y + "' width='" + fx(w) + "' height='22' rx='5' fill='" + (big ? "#f5c04a" : "#60a5fa") + "'/><text x='" + fx(56 + w) + "' y='" + (y + 16) + "' fill='#fff' font-size='14' font-weight='700' font-family='Inter,sans-serif'>" + e.erd + "%</text>"; });
    return s + "</svg>";
  };
  C.hhSvg = function (o, pulses, gates) {
    var x0 = 46, pw = 584, top = 12, ph = 200, T = 100, i, s, vy = function (V) { return top + (60 - V) / 140 * ph; }, tx = function (t) { return x0 + t / T * pw; };
    var H = gates ? 410 : 270;
    s = "<svg viewBox='0 0 640 " + H + "' xmlns='http://www.w3.org/2000/svg' role='img' aria-label='Grafik potensial membran model Hodgkin-Huxley' style='width:100%;height:auto;display:block;background:#0f1420'>";
    for (i = -80; i <= 60; i += 20) s += "<line x1='" + x0 + "' y1='" + fx(vy(i)) + "' x2='" + (x0 + pw) + "' y2='" + fx(vy(i)) + "' stroke='#1e293b'/><text x='40' y='" + fx(vy(i) + 4) + "' fill='#94a3b8' font-size='13' text-anchor='end' font-family='Inter,sans-serif'>" + i + "</text>";
    s += "<line x1='" + x0 + "' y1='" + fx(vy(-65)) + "' x2='" + (x0 + pw) + "' y2='" + fx(vy(-65)) + "' stroke='#64748b' stroke-dasharray='4 4'/><text x='" + (x0 + pw - 4) + "' y='" + fx(vy(-65) - 4) + "' fill='#64748b' font-size='13' text-anchor='end' font-family='Inter,sans-serif'>istirahat ≈ −65 mV</text>";
    for (i = 0; i <= T; i += 10) s += "<text x='" + fx(tx(i)) + "' y='" + (top + ph + 14) + "' fill='#94a3b8' font-size='13' text-anchor='middle' font-family='Inter,sans-serif'>" + i + "</text>";
    s += "<text x='" + (x0 + pw) + "' y='" + (top + ph + 28) + "' fill='#94a3b8' font-size='13' text-anchor='end' font-family='Inter,sans-serif'>ms</text><text x='6' y='10' fill='#94a3b8' font-size='13' font-family='Inter,sans-serif'>mV</text>";
    pulses.forEach(function (p) { s += "<rect x='" + fx(tx(p.t0)) + "' y='" + (top + ph + 34) + "' width='" + fx(Math.max(2, p.dur / T * pw)) + "' height='7' rx='3' fill='#f5c04a'/><text x='" + fx(tx(p.t0) + 3) + "' y='" + (top + ph + 56) + "' fill='#f5c04a' font-size='13' font-family='Inter,sans-serif'>" + f1(p.I) + " µA/cm²</text>"; });
    var pts = []; for (i = 0; i < o.t.length; i++) pts.push(fx(tx(o.t[i])) + "," + fx(vy(o.V[i])));
    s += "<polyline points='" + pts.join(" ") + "' fill='none' stroke='#38bdf8' stroke-width='1.8' stroke-linejoin='round'/>";
    if (gates) {
      var gy = function (v) { return 296 + (1 - v) * 90; };
      s += "<text x='6' y='288' fill='#94a3b8' font-size='13' font-family='Inter,sans-serif'>gerbang (0–1): m (aktivasi Na⁺) · h (inaktivasi Na⁺) · n (aktivasi K⁺)</text><rect x='" + x0 + "' y='296' width='" + pw + "' height='90' fill='none' stroke='#1e293b'/>";
      [["m", "#f87171"], ["h", "#4ade80"], ["n", "#a78bfa"]].forEach(function (g) { var p2 = []; for (var k = 0; k < o.t.length; k++) p2.push(fx(tx(o.t[k])) + "," + fx(gy(o[g[0]][k]))); s += "<polyline points='" + p2.join(" ") + "' fill='none' stroke='" + g[1] + "' stroke-width='1.5'/><text x='" + (x0 + 6 + ["m", "h", "n"].indexOf(g[0]) * 22) + "' y='408' fill='" + g[1] + "' font-size='13' font-weight='700' font-family='Inter,sans-serif'>" + g[0] + "</text>"; });
    }
    return s + "</svg>";
  };

  /* =====================  bahan ajar  ===================== */
  var ECG_INFO = {
    nsr: { ciri: ["Laju 60–100 x/menit", "Irama teratur (jarak R–R sama)", "Gelombang P ada sebelum setiap QRS", "Interval PR 0,12–0,20 detik", "QRS sempit (<0,12 detik)", "Segmen ST isoelektrik, gelombang T tegak"], klinis: "EKG normal tidak menyingkirkan penyakit jantung bila gejala menetap.", tindak: "Tidak ada kelainan irama pada rekaman ini." },
    tachy: { ciri: ["Laju >100 x/menit", "Irama teratur", "P normal di depan tiap QRS (asal sinus)", "QRS sempit"], klinis: "Biasanya respons terhadap penyebab lain: demam, nyeri, cemas, anemia, hipovolemia, hipertiroid, obat/stimulan.", tindak: "Cari dan atasi penyebabnya; menekan laju saja bukan tujuannya." },
    brady: { ciri: ["Laju <60 x/menit", "Irama teratur", "P normal di depan tiap QRS", "QRS sempit"], klinis: "Bisa fisiologis (atlet, tidur) atau patologis: obat penyekat beta/CCB, hipotiroid, hiperkalemia, sindrom sinus sakit, peningkatan tekanan intrakranial.", tindak: "Nilai gejala & stabilitas hemodinamik; bila bergejala cari penyebab dan ikuti protokol bradikardia (mis. atropin, pacu) di bawah supervisi." },
    af: { ciri: ["Irama tidak teratur sama sekali (irregularly irregular)", "Tidak ada gelombang P yang jelas; garis dasar bergetar (gelombang fibrilasi)", "QRS umumnya sempit", "Laju ventrikel bervariasi"], klinis: "Faktor risiko: hipertensi, usia lanjut, gagal jantung, penyakit katup (mis. stenosis mitral), hipertiroid, alkohol. Risiko utama: stroke kardioembolik.", tindak: "Nilai stabilitas; kendalikan laju/irama; hitung risiko stroke (mis. CHA₂DS₂-VASc) untuk keputusan antikoagulan." },
    stemi: { ciri: ["Elevasi segmen ST cembung ('tombstone') yang menyatu dengan T", "Gelombang T dapat meninggi (hiperakut)", "Laju dan irama bisa normal", "Di klinis: ST naik pada ≥2 sadapan berdekatan, sering dengan depresi ST resiprokal"], klinis: "Satu sadapan saja tidak cukup untuk diagnosis: di klinis wajib 12 sadapan dan gejala. Nyeri dada tipikal + elevasi ST = kegawatan.", tindak: "Aktifkan alur reperfusi segera (PCI primer atau fibrinolitik sesuai fasilitas) tanpa menunggu hasil enzim jantung." },
    avb3: { ciri: ["Gelombang P teratur dan QRS teratur, tetapi tidak berhubungan (disosiasi AV)", "Laju atrium > laju ventrikel", "Laju ventrikel lambat (irama pengganti) sekitar 30–45 x/menit", "Interval PR berubah-ubah; QRS bisa lebar"], klinis: "Penyebab: iskemia/infark (terutama inferior), degenerasi sistem konduksi, obat, hiperkalemia, miokarditis.", tindak: "Sering perlu pacu jantung (sementara bila tidak stabil, lalu permanen); cari penyebab yang reversibel." }
  };
  var ECG_STEPS = ["Laju — hitung jumlah QRS pada strip 6 detik lalu kalikan 10", "Irama — bandingkan jarak R–R: teratur atau tidak?", "Gelombang P — ada? tiap P diikuti QRS?", "Interval PR (0,12–0,20 s) — apakah P dan QRS berhubungan?", "QRS — sempit (<0,12 s) atau lebar?", "Segmen ST & gelombang T — naik, turun, atau normal?"];
  var XR_INFO = {
    nrm: { ciri: ["Lapang paru lusen simetris dengan corak bronkovaskular halus", "Sudut kostofrenikus lancip, diafragma berbentuk kubah halus", "Siluet jantung dengan CTR <0,5; trakea di garis tengah", "Tidak ada opasitas fokal, garis pleura, atau cairan"], tindak: "Foto normal tidak menyingkirkan penyakit; korelasikan dengan klinis." },
    pna: { ciri: ["Opasitas ruang udara (konsolidasi) tidak tegas batasnya", "Air bronchogram: saluran napas berisi udara tampak sebagai garis gelap di dalam opasitas", "Tidak ada penciutan volume yang nyata, tanda siluet bila menempel batas jantung/diafragma"], tindak: "Diagnosis menggabungkan klinis (demam, batuk, sesak) dengan foto. Pertimbangan antibiotik sesuai pedoman; foto ulang bila tidak membaik." },
    eff: { ciri: ["Opasitas homogen di zona bawah, batas atas cekung membentuk meniskus", "Sudut kostofrenikus tumpul / terhapus", "Pada jumlah besar, mediastinum bisa terdorong menjauhi sisi cairan"], tindak: "Konfirmasi dengan USG/foto dekubitus lateral; torakosentesis diagnostik untuk menentukan eksudat vs transudat (kriteria Light)." },
    ptx: { ciri: ["Garis pleura viseral tipis, terpisah dari dinding dada", "Di lateral garis tidak ada corak paru (sangat lusen)", "Paru yang kolaps mengecil ke arah hilus"], tindak: "Bila tension (mediastinum bergeser menjauh, hemodinamik terganggu) adalah diagnosis klinis, jangan menunggu foto; dekompresi segera. Kasus lain: observasi, aspirasi, atau pemasangan WSD sesuai ukuran & gejala." },
    cmg: { ciri: ["Siluet jantung melebar: CTR >0,5 pada foto PA tegak", "CTR = lebar jantung ÷ lebar toraks terdalam", "Foto AP/berbaring bisa melebih-lebihkan ukuran jantung"], tindak: "Cari penyebab: kardiomiopati, hipertensi lama, penyakit katup, efusi perikard. Lanjutkan dengan EKG dan ekokardiografi." },
    nod: { ciri: ["Bayangan bulat/lonjong berbatas relatif tegas, <3 cm (≥3 cm disebut massa)", "Tanda jinak: kalsifikasi pola khas, stabil >2 tahun", "Tanda mencurigakan: tepi spikulata, ukuran besar, pertumbuhan, perokok/usia lanjut"], tindak: "Bandingkan dengan foto lama, lanjutkan CT toraks; tata laksana selanjutnya mengikuti stratifikasi risiko keganasan." }
  };
  var DR_INFO = [
    { tindak: "Skrining ulang berkala (umumnya 1–2 tahun menurut pedoman setempat) dan kendalikan gula darah, tekanan darah, serta lipid." },
    { tindak: "Kendali faktor risiko ketat; pemeriksaan ulang sekitar 12 bulan (interval berbeda antar pedoman)." },
    { tindak: "Rujuk ke dokter mata; pemantauan lebih sering (kira-kira 3–6 bulan) dan nilai juga edema makula diabetik." },
    { tindak: "Risiko tinggi menjadi proliferatif dalam waktu dekat: rujuk segera ke dokter mata (laser panretinal/anti-VEGF diputuskan spesialis)." },
    { tindak: "Kegawatan mata: rujuk segera. Terapi oleh spesialis (laser panretinal, anti-VEGF, vitrektomi bila perdarahan vitreus/traksi)." }
  ];
  var EEG_INFO = {
    kiri: "ERD paling jelas di C4: korteks motorik KANAN mengatur tangan KIRI (kontralateral).",
    kanan: "ERD paling jelas di C3: korteks motorik KIRI mengatur tangan KANAN (kontralateral).",
    kaki: "ERD paling jelas di Cz: area motorik kaki berada di garis tengah (celah interhemisfer), paling baik terekam di Cz."
  };
  var VIG = {
    ekg: { nsr: ["Perempuan 26 th, pemeriksaan kesehatan untuk pekerjaan. Tanpa keluhan.", "Laki-laki 40 th, kontrol rutin, tidak ada nyeri dada maupun sesak."], tachy: ["Laki-laki 30 th, demam tinggi 3 hari, tampak lemas dan berkeringat.", "Perempuan 22 th, sangat cemas sebelum ujian, jantung terasa berdebar cepat."], brady: ["Laki-laki 24 th, atlet lari jarak jauh, diperiksa saat istirahat tanpa keluhan.", "Perempuan 68 th, pusing dan mudah lelah sejak mulai obat tekanan darah baru."], af: ["Perempuan 74 th, hipertensi lama, berdebar tidak teratur sejak pagi.", "Laki-laki 66 th, mudah lelah dan sesak ringan saat berjalan, nadi teraba tidak teratur."], stemi: ["Laki-laki 58 th, perokok, nyeri dada seperti tertindih 40 menit menjalar ke lengan kiri, keringat dingin.", "Laki-laki 63 th, diabetes, nyeri dada hebat 1 jam disertai mual."], avb3: ["Perempuan 79 th, pingsan mendadak, nadi teraba sangat lambat.", "Laki-laki 70 th, pusing dan hampir pingsan, nadi sekitar 36 x/menit."] },
    xr: { nrm: ["Laki-laki 28 th, rontgen dada untuk syarat kerja, tanpa keluhan."], pna: ["Anak 6 th, demam 3 hari, batuk berdahak, napas cepat.", "Laki-laki 55 th, demam menggigil, batuk berdahak dan nyeri dada saat menarik napas."], eff: ["Perempuan 60 th, sesak bertahap 2 minggu, batuk kering, berat badan turun.", "Laki-laki 45 th, sesak dan nyeri dada tumpul, perkusi redup di dada bawah."], ptx: ["Laki-laki 20 th, tinggi kurus, tiba-tiba nyeri dada tajam dan sesak saat istirahat.", "Perempuan 30 th, sesak mendadak setelah batuk hebat."], cmg: ["Laki-laki 67 th, sesak saat aktivitas, kedua tungkai bengkak, hipertensi lama.", "Perempuan 59 th, mudah lelah, tidur butuh bantal tinggi."], nod: ["Laki-laki 62 th, perokok berat 40 tahun, foto skrining tanpa gejala.", "Perempuan 50 th, batuk ringan lama; foto pra-operasi memperlihatkan bayangan bulat."] },
    dr: [["Perempuan 45 th, DM tipe 2 baru 1 tahun, skrining mata rutin, penglihatan baik."], ["Laki-laki 52 th, DM tipe 2 sejak 6 tahun, skrining tahunan tanpa keluhan."], ["Perempuan 58 th, DM 10 tahun, HbA1c sering >8%, penglihatan masih baik."], ["Laki-laki 61 th, DM 15 tahun, kontrol tidak teratur, penglihatan mulai kabur."], ["Perempuan 55 th, DM 18 tahun, tiba-tiba melihat bayangan melayang dan penglihatan menurun."]],
    eeg: ["Sesi antarmuka otak-komputer (BCI): peserta duduk tenang, melihat tanda pada layar lalu MEMBAYANGKAN satu gerakan (tanpa menggerakkan anggota tubuh) selama 3 detik."]
  };
  var MODS = [
    { id: "ekg", ic: "💓", t: "EKG", sub: "6 irama & STEMI · gaya PTB-XL", paper: "PTB-XL (PhysioNet): ±21.800 rekaman EKG 12 sadapan dari ±18.900 pasien, berlabel lima kelompok besar (NORM, MI, STTC, CD, HYP) untuk melatih dan membandingkan model deep learning.", build: "Bangun sendiri: klasifikasi EKG dengan 1D CNN." },
    { id: "rontgen", ic: "🫁", t: "Rontgen Dada", sub: "Pneumonia, efusi, pneumotoraks · gaya CheXNet", paper: "CheXNet (Stanford, 2017): CNN 121 lapis yang dilatih pada NIH ChestX-ray14 (±112.000 foto dada frontal, 14 penyakit) untuk mendeteksi pneumonia.", build: "Bangun sendiri: fine-tune CNN pada 100.000+ foto dada." },
    { id: "retina", ic: "👁️", t: "Retina Diabetik", sub: "Derajat retinopati · skala ICDR", paper: "Gulshan dkk., Google, JAMA 2016: jaringan dalam yang menilai retinopati diabetik dari foto fundus (data pelatihan: foto berlabel dokter mata). Dataset EyePACS di Kaggle berisi foto berlabel derajat 0–4.", build: "Bangun sendiri: latih CNN untuk menilai derajat dari foto retina." },
    { id: "eeg", ic: "🧠", t: "EEG Motor Imagery", sub: "Tangan kiri / kanan / kaki · gaya EEGNet", paper: "EEGNet (2018): CNN ringkas untuk EEG. BCI Competition IV 2a: 9 orang, 22 kanal, 4 kelas gerakan yang dibayangkan (tangan kiri, kanan, kaki, lidah), 250 Hz.", build: "Bangun sendiri: bedakan tangan kiri vs kanan hanya dari EEG." },
    { id: "saraf", ic: "⚡", t: "Simulasi Saraf", sub: "Potensial aksi · Hodgkin–Huxley", paper: "Hodgkin & Huxley (Cambridge, 1952): empat persamaan (V, m, h, n) yang menjelaskan potensial aksi akson cumi-cumi raksasa; Nobel Fisiologi/Kedokteran 1963.", build: "Bangun sendiri: buat neuron menembak di laptopmu — simulator di sini memakai persamaan aslinya." }
  ];
  var MOD = {}; MODS.forEach(function (m) { MOD[m.id] = m; });

  /* =====================  kasus & skor  ===================== */
  var KEY = "asterion.lab.v1", PROG = { ekg: { n: 0, ok: 0 }, rontgen: { n: 0, ok: 0 }, retina: { n: 0, ok: 0 }, eeg: { n: 0, ok: 0 }, hh: { exp: {}, chal: 0 }, streak: 0, best: 0 };
  function loadProg() { try { var o = JSON.parse(localStorage.getItem(KEY) || "null"); if (o && typeof o === "object") { for (var k in PROG) if (o[k] != null) PROG[k] = o[k]; if (!PROG.hh || !PROG.hh.exp) PROG.hh = { exp: {}, chal: 0 }; } } catch (e) {} }
  function saveProg() { try { localStorage.setItem(KEY, JSON.stringify(PROG)); } catch (e) {} }
  C.progRef = function () { return PROG; };
  C.stateRef = function () { return ST; };
  var ST = { view: "home", mod: null, from: null, kase: null, ans: {}, done: false, good: false, guide: false, n: 0 };
  var HH = { I: 10, dur: 50, na: 100, k: 100, gates: false, ei: 0, pred: null, chalMsg: "" }, RHEO = null;

  C.newCase = function (mod) {
    var seed = newSeed(), r = rng(seed ^ 0x9e3779b9), k = { mod: mod, seed: seed, q: [] }, dx;
    if (mod === "ekg") { dx = pick(r, ECG_DX); k.c = C.ecgGen(dx, seed); k.dx = dx; k.vig = pick(r, VIG.ekg[dx]); k.q.push({ t: "Apa diagnosis dari rekaman ini?", opts: makeOptions(r, ECG_DX, dx, 4).map(function (d) { return { k: d, l: ECG_NAME[d] }; }), ans: dx }); k.name = ECG_NAME[dx]; }
    else if (mod === "rontgen") {
      dx = pick(r, XR_DX); k.c = C.xrayCase(dx, seed); k.dx = dx; k.vig = pick(r, VIG.xr[dx]); k.name = XR_NAME[dx];
      k.q.push({ t: "Apa temuan utama pada foto dada ini?", opts: makeOptions(r, XR_DX, dx, 4).map(function (d) { return { k: d, l: XR_NAME[d] }; }), ans: dx });
      if (dx === "pna" || dx === "eff" || dx === "ptx" || dx === "nod") k.q.push({ t: "Di sisi mana kelainannya? (R pada gambar = kanan pasien)", opts: [{ k: "R", l: "Paru kanan pasien (sisi KIRI gambar)" }, { k: "L", l: "Paru kiri pasien (sisi KANAN gambar)" }], ans: k.c.side });
    } else if (mod === "retina") {
      var g = ri(r, 0, 4); k.c = C.retinaCase(g, seed); k.dx = g; k.vig = pick(r, VIG.dr[g]); k.name = DR_NAME[g];
      k.q.push({ t: "Berapa derajat retinopati diabetik pada fundus ini (skala ICDR)?", opts: DR_NAME.map(function (n, i) { return { k: String(i), l: n }; }), ans: String(g) });
    } else if (mod === "eeg") {
      dx = pick(r, EEG_DX); k.c = C.eegCase(dx, seed); k.dx = dx; k.vig = VIG.eeg[0]; k.name = EEG_NAME[dx];
      k.q.push({ t: "Gerakan apa yang dibayangkan peserta?", opts: EEG_DX.map(function (d) { return { k: d, l: EEG_NAME[d] }; }), ans: dx });
    }
    return k;
  };
  function startCase(mod) { var real = mod === "acak" ? ["ekg", "rontgen", "retina", "eeg"][Math.floor(Math.random() * 4)] : mod; ST.view = "case"; ST.mod = mod; ST.real = real; ST.kase = C.newCase(real); ST.ans = {}; ST.done = false; ST.good = false; ST.guide = false; ST.n++; }
  function answered() { var k = ST.kase; return k.q.every(function (q, i) { return ST.ans[i] != null; }); }
  function pct(o) { return o.n ? Math.round(o.ok / o.n * 100) : 0; }

  /* =====================  tampilan  ===================== */
  var CSS = ".lab-hero h2{margin:0 0 6px;font-size:22px}.lab-hero p{margin:0 0 4px;color:var(--mut);font-size:14px;line-height:1.55}" +
    ".lab-disc{font-size:12px;color:var(--mut);border-left:3px solid var(--gold);padding:6px 10px;margin:12px 0;line-height:1.5}" +
    ".lab-grid{display:grid;grid-template-columns:1fr;gap:10px;margin:12px 0}@media(min-width:640px){.lab-grid{grid-template-columns:1fr 1fr}}" +
    ".lab-card{display:flex;gap:12px;align-items:center;padding:14px;border-radius:16px;border:1px solid var(--line);background:rgba(255,255,255,.05);color:inherit;text-decoration:none}.lab-card:hover{border-color:var(--gold)}" +
    ".lab-card .ic{font-size:30px;line-height:1}.lab-card b{display:block;font-size:15px}.lab-card small{display:block;color:var(--mut);font-size:12px;margin-top:2px}.lab-card .st{color:var(--gold);font-size:12px;margin-top:4px;font-weight:700}" +
    ".lab-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:10px}.lab-top h2{margin:0;font-size:20px}.lab-sub{color:var(--mut);font-size:12px;margin-top:3px}.lab-back{font-size:12px;color:var(--gold);text-decoration:none;white-space:nowrap}" +
    ".lab-fig{border-radius:14px;overflow:hidden;border:1px solid var(--line);background:#0f1420;max-width:640px}.lab-fig+.lab-fig{margin-top:8px}" +
    ".lab-vig{font-size:13px;color:var(--mut);line-height:1.55;margin:0 0 10px;font-style:italic}.lab-q{font-weight:700;margin:14px 0 6px;font-size:15px}" +
    ".lab-opt{display:block;width:100%;max-width:640px;text-align:left;margin:6px 0;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:rgba(255,255,255,.06);color:inherit;font:600 14px/1.35 inherit;font-family:inherit;cursor:pointer}" +
    ".lab-opt:hover:not([disabled]){border-color:var(--gold)}.lab-opt[disabled]{cursor:default}.lab-opt.ok{border-color:#4ade80;background:rgba(74,222,128,.16)}.lab-opt.bad{border-color:#f87171;background:rgba(248,113,113,.16)}" +
    ".lab-fb{max-width:640px;margin-top:14px;padding:14px;border-radius:14px;border:1px solid var(--line);background:rgba(255,255,255,.05);font-size:14px;line-height:1.55}.lab-fb.ok{border-color:#4ade80}.lab-fb.bad{border-color:#f87171}" +
    ".lab-v{font-weight:800;font-size:16px;margin-bottom:6px}.lab-fb h4{margin:12px 0 4px;font-size:13px;color:var(--gold);text-transform:uppercase;letter-spacing:.04em}.lab-fb ul,.lab-fb ol{margin:4px 0 4px 18px;padding:0}.lab-fb li{margin:2px 0}" +
    ".lab-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.lab-det{max-width:640px;margin:10px 0;border:1px solid var(--line);border-radius:12px;padding:8px 12px;font-size:13px;line-height:1.55}.lab-det summary{cursor:pointer;font-weight:700}" +
    ".lab-sl{width:100%;max-width:640px;margin:2px 0 10px}.lab-sec{max-width:640px;margin:18px 0 8px;font-size:16px}.lab-ro{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:13px;margin:8px 0;color:var(--mut)}.lab-ro b{color:inherit}" +
    ":root[data-theme='light'] .lab-card,:root[data-theme='light'] .lab-opt,:root[data-theme='light'] .lab-fb{background:rgba(255,255,255,.75)}";
  function injectCss() { if (document.getElementById("lab-css")) return; var st = document.createElement("style"); st.id = "lab-css"; st.textContent = CSS; document.head.appendChild(st); }

  function statLine(id) {
    if (id === "saraf") { var d = Object.keys(PROG.hh.exp).length, ok = 0; for (var k in PROG.hh.exp) ok += PROG.hh.exp[k] ? 1 : 0; return d ? "Eksperimen: " + ok + "/" + d + " prediksi benar" + (PROG.hh.chal ? " · tantangan ✓" : "") : "Belum dicoba"; }
    var o = PROG[id]; return o && o.n ? o.n + " kasus · " + pct(o) + "% benar" : "Belum dicoba";
  }
  function viewHome() {
    var h = "<div class='lab-hero'><h2>🩺 Lab Diagnosis</h2><p>Latih matamu menegakkan diagnosis dari lima topik paper AI-medis: baca EKG, rontgen dada, dan retina, tebak gerakan dari EEG, lalu uji intuisi sarafmu lewat simulasi. Setiap kasus dibangkitkan acak di perangkatmu.</p></div>" +
      "<div class='lab-disc'>Gambar dan sinyal di sini <b>sintetis/skematik</b> untuk belajar. Bukan data pasien dan bukan alat diagnosis klinis. Skor tersimpan di perangkat ini saja.</div>";
    if (PROG.streak || PROG.best) h += "<div class='lab-ro'><span>🔥 Beruntun: <b>" + PROG.streak + "</b></span><span>🏆 Terbaik: <b>" + PROG.best + "</b></span></div>";
    h += "<div class='lab-grid'>";
    MODS.forEach(function (m) { h += "<a class='lab-card' href='#/lab/" + m.id + "'><span class='ic'>" + m.ic + "</span><span><b>" + m.t + "</b><small>" + m.sub + "</small><span class='st'>" + statLine(m.id) + "</span></span></a>"; });
    h += "<a class='lab-card' href='#/lab/acak'><span class='ic'>🎲</span><span><b>Mode Acak</b><small>Campur EKG, rontgen, retina, dan EEG</small><span class='st'>Seperti ujian: tebak dulu jenis gambarnya</span></span></a></div>";
    h += "<button class='btn s sm' data-lab='reset'>Reset skor</button>";
    return h;
  }
  function pageHead(m, extra) { return "<div class='lab-top'><div><h2>" + m.ic + " " + m.t + "</h2><div class='lab-sub'>" + extra + "</div></div><a class='lab-back' href='#/lab'>← Semua latihan</a></div>"; }
  function about(m) { return "<details class='lab-det'><summary>Tentang paper & data</summary><p style='margin:8px 0 4px'>" + m.paper + "</p><p style='margin:4px 0'><b>" + m.build + "</b></p></details>"; }

  function figHtml(k) {
    var g = ST.guide;
    if (k.mod === "ekg") return "<div class='lab-fig'>" + C.ecgSvg(k.c, g) + "</div>";
    if (k.mod === "rontgen") return "<div class='lab-fig' style='max-width:420px'>" + C.xraySvg(k.c, g) + "</div>";
    if (k.mod === "retina") return "<div class='lab-fig' style='max-width:420px'>" + C.retinaSvg(k.c, g) + "</div>";
    return "<div class='lab-fig'>" + C.eegSvg(k.c) + "</div>" + (ST.done ? "<div class='lab-fig'>" + C.eegBarsSvg(k.c) + "</div>" : "");
  }
  function li(a) { return "<ul>" + a.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>"; }
  function fbBody(k) {
    var c = k.c, h = "";
    if (k.mod === "ekg") {
      var I = ECG_INFO[k.dx];
      h += "<h4>Yang terukur pada rekaman ini</h4>" + li(["Laju ventrikel ≈ <b>" + c.hr + " x/menit</b> (dari " + c.r.length + " QRS dalam 6 detik)", "Variasi jarak R–R ≈ " + Math.round(c.rrCV * 100) + "% (" + (c.rrCV > 0.1 ? "tidak teratur" : "teratur") + ")"].concat(c.atrialRate ? ["Laju atrium ≈ <b>" + c.atrialRate + " x/menit</b> (segitiga biru = P) — lebih cepat dari ventrikel, tidak berpasangan dengan QRS"] : []));
      h += "<h4>Ciri " + ECG_NAME[k.dx] + "</h4>" + li(I.ciri) + "<h4>Poin klinis</h4><p style='margin:4px 0'>" + I.klinis + "</p><p style='margin:4px 0'><b>Sikap awal:</b> " + I.tindak + "</p>";
      h += "<h4>Urutan membaca EKG</h4><ol>" + ECG_STEPS.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ol>";
    } else if (k.mod === "rontgen") {
      var X = XR_INFO[k.dx], loc = "";
      if (k.dx === "pna") loc = "Opasitas di zona " + c.zone + " paru " + (c.side === "R" ? "kanan" : "kiri") + " pasien (tampak di sisi " + (c.side === "R" ? "kiri" : "kanan") + " gambar).";
      else if (k.dx === "eff" || k.dx === "ptx" || k.dx === "nod") loc = "Kelainan di paru " + (c.side === "R" ? "kanan" : "kiri") + " pasien (sisi " + (c.side === "R" ? "kiri" : "kanan") + " gambar, karena huruf R ada di kiri gambar).";
      h += "<h4>Pada gambar ini</h4>" + li([loc || "Tidak ada opasitas fokal, cairan, maupun garis pleura.", "CTR ≈ <b>" + String(c.ctr).replace(".", ",") + "</b> (" + (c.ctr > 0.5 ? "melebar" : "normal") + ")"]);
      h += "<h4>Ciri " + XR_NAME[k.dx] + "</h4>" + li(X.ciri) + "<p style='margin:6px 0'><b>Sikap awal:</b> " + X.tindak + "</p>";
      h += "<h4>Urutan membaca foto dada</h4>" + li(["Kualitas & orientasi (marker R/L, inspirasi cukup, tidak miring)", "Airway & mediastinum, lalu jantung (CTR)", "Paru: bandingkan kiri-kanan zona demi zona", "Pleura & sudut kostofrenikus, diafragma", "Tulang & jaringan lunak; terakhir 'tempat tersembunyi' (apeks, belakang jantung, di bawah diafragma)"]);
    } else if (k.mod === "retina") {
      h += "<h4>Temuan pada gambar ini</h4>" + li(C.retinaFindings(c)) + "<h4>Cara menentukan derajat (skala ICDR)</h4><ol><li>Ada neovaskularisasi atau perdarahan preretina/vitreus? → <b>PDR</b></li><li>Aturan 4-2-1: perdarahan >20 di tiap 4 kuadran, venous beading ≥2 kuadran, atau IRMA ≥1 kuadran? → <b>NPDR berat</b></li><li>Lebih dari sekadar mikroaneurisma (perdarahan, eksudat, cotton-wool) tetapi belum berat? → <b>NPDR sedang</b></li><li>Hanya mikroaneurisma? → <b>NPDR ringan</b></li><li>Tidak ada lesi? → <b>tanpa DR</b></li></ol><h4>Tindak lanjut umum</h4><p style='margin:4px 0'>" + DR_INFO[c.grade].tindak + " Interval kontrol dan terapi mengikuti pedoman setempat dan dokter spesialis mata. Edema makula diabetik dinilai terpisah.</p>";
    } else {
      h += "<h4>Yang terukur</h4>" + li(c.erd.map(function (e) { return e.ch + ": daya ritme mu turun <b>" + e.erd + "%</b> saat membayangkan"; })) + "<p style='margin:6px 0'>" + EEG_INFO[k.dx] + "</p>";
      h += "<h4>Mengapa begini?</h4><p style='margin:4px 0'>ERD (<i>event-related desynchronization</i>) adalah turunnya daya ritme mu (8–12 Hz) di atas korteks sensorimotor ketika area itu aktif, termasuk saat gerakan hanya dibayangkan. EEGNet belajar pola frekuensi-spasial seperti ini secara otomatis; metode klasiknya CSP + LDA. Satu percobaan EEG berisik, itulah sebabnya sistem BCI nyata merata-ratakan banyak percobaan.</p>";
    }
    return h;
  }
  function viewCase() {
    var k = ST.kase, m = MOD[ST.real], o = PROG[ST.real], h = pageHead(ST.mod === "acak" ? { ic: "🎲", t: "Mode Acak" } : m, "Kasus #" + ST.n + (ST.mod === "acak" ? " · " + m.t : "") + " · skor " + (o.ok || 0) + "/" + (o.n || 0));
    h += figHtml(k) + "<p class='lab-vig' style='margin-top:10px'>" + k.vig + "</p>";
    k.q.forEach(function (q, qi) {
      h += "<div class='lab-q'>" + (k.q.length > 1 ? (qi + 1) + ". " : "") + q.t + "</div>";
      q.opts.forEach(function (op) {
        var a = ST.ans[qi], cls = "";
        if (a != null) { if (op.k === q.ans) cls = " ok"; else if (op.k === a) cls = " bad"; }
        h += "<button class='lab-opt" + cls + "' data-lab='opt' data-q='" + qi + "' data-k='" + op.k + "'" + (a != null ? " disabled" : "") + ">" + op.l + "</button>";
      });
    });
    if (ST.done) {
      h += "<div class='lab-fb " + (ST.good ? "ok" : "bad") + "'><div class='lab-v'>" + (ST.good ? "✅ Tepat!" : "❌ Belum tepat.") + " Jawabannya: " + k.name + "</div>" + fbBody(k) +
        "<div class='lab-row'>" + (k.mod !== "eeg" ? "<button class='btn s' data-lab='guide'>" + (ST.guide ? "Sembunyikan penanda" : "Tampilkan penanda") + "</button>" : "") + "<button class='btn' data-lab='next'>Kasus berikutnya ›</button></div></div>";
    }
    return h + (ST.mod === "acak" ? "" : about(m));
  }

  /* ---- simulasi saraf ---- */
  var EXPS = [
    { t: "Stimulus di bawah ambang", sc: "Kamu menyuntikkan arus depolarisasi kecil (1,0 µA/cm²) selama 50 ms ke akson cumi-cumi raksasa. Apa yang terjadi?", opts: [{ k: "a", l: "Potensial aksi penuh muncul" }, { k: "b", l: "Depolarisasi kecil lalu kembali ke istirahat — tidak ada potensial aksi" }, { k: "c", l: "Membran menjadi hiperpolarisasi" }], ans: "b", run: { I: 1, dur: 50, na: 100, k: 100 },
      why: function (o) { return "Arus 1,0 berada di bawah ambang (rheobase ≈ " + f1(rheo()) + " µA/cm² untuk stimulus 50 ms). Puncaknya hanya ≈ " + f1(o.peak) + " mV: arus bocor dan K⁺ keluar menahan depolarisasi sebelum kanal Na⁺ cukup terbuka."; } },
    { t: "Hukum semua-atau-tidak", sc: "Arus dinaikkan jauh di atas ambang menjadi 10 µA/cm² (dari 3 µA/cm² yang sudah memicu potensial aksi). Apa yang berubah?", opts: [{ k: "a", l: "Amplitudo potensial aksi menjadi jauh lebih besar" }, { k: "b", l: "Amplitudo hampir sama, tetapi frekuensi tembakan meningkat" }, { k: "c", l: "Potensial aksi berhenti karena kanal Na⁺ jenuh" }], ans: "b", run: { I: 10, dur: 50, na: 100, k: 100 },
      why: function (o) { var a = C.hhStep(3, 50); return "Pada 3 µA/cm²: " + a.spikes.length + " potensial aksi (puncak " + f1(a.peak) + " mV). Pada 10 µA/cm²: " + o.spikes.length + " potensial aksi (puncak " + f1(o.peak) + " mV). Amplitudo praktis tetap; intensitas stimulus dikodekan sebagai frekuensi."; } },
    { t: "Tetrodotoksin (TTX)", sc: "TTX memblok kanal Na⁺ bergerbang tegangan. Dengan arus yang sama (10 µA/cm²) tetapi kanal Na⁺ diblok sepenuhnya, apa yang terjadi?", opts: [{ k: "a", l: "Potensial aksi tetap muncul, hanya lebih lambat" }, { k: "b", l: "Tidak ada potensial aksi; hanya depolarisasi pasif" }, { k: "c", l: "Potensial aksi menjadi lebih besar" }], ans: "b", run: { I: 10, dur: 50, na: 0, k: 100 },
      why: function (o) { return "Tanpa arus Na⁺ tidak ada fase naik regeneratif. Membran hanya terdepolarisasi pasif (puncak ≈ " + f1(o.peak) + " mV). Inilah dasar racun tetrodotoksin (ikan buntal) dan sebagian anestesi lokal."; } },
    { t: "Blok sebagian kanal K⁺", sc: "Sebagian kanal K⁺ diblok (konduktansi K⁺ menjadi 80%). Stimulus 1,8 µA/cm² selama 50 ms, padahal rheobase normal ≈ 2,2. Apa yang terjadi?", opts: [{ k: "a", l: "Tetap tidak ada potensial aksi, 1,8 masih di bawah ambang" }, { k: "b", l: "Potensial aksi muncul: arus K⁺ keluar berkurang sehingga ambang turun" }, { k: "c", l: "Potensial aksi muncul hanya jika kanal Na⁺ ditambah" }], ans: "b", run: { I: 1.8, dur: 50, na: 100, k: 80 },
      why: function (o) { return "Arus K⁺ keluar melawan depolarisasi. Dengan konduktansi K⁺ 80%, rheobase turun dari ≈ " + f1(rheo()) + " menjadi ≈ " + f1(rheoK(80)) + " µA/cm², sehingga 1,8 sudah memicu " + o.spikes.length + " potensial aksi. (Blok K⁺ yang jauh lebih besar membuat model berosilasi sendiri, jadi slider dibatasi sampai 70%.)"; } },
    { t: "Masa refrakter", sc: "Dua stimulus singkat identik (1 ms, 20 µA/cm²) diberikan berselang hanya 3 ms. Pada stimulus pertama muncul potensial aksi. Bagaimana dengan stimulus kedua?", opts: [{ k: "a", l: "Muncul potensial aksi kedua yang sama besar" }, { k: "b", l: "Tidak memicu potensial aksi karena jatuh pada masa refrakter" }, { k: "c", l: "Menghapus potensial aksi pertama" }], ans: "b", run: { pulses: [{ t0: 10, dur: 1, I: 20 }, { t0: 13, dur: 1, I: 20 }], na: 100, k: 100 },
      why: function (o) { var b = C.hhRun({ T: 100, pulses: [{ t0: 10, dur: 1, I: 20 }, { t0: 25, dur: 1, I: 20 }], naPct: 100, kPct: 100 }); return "Berselang 3 ms: " + o.spikes.length + " potensial aksi. Kanal Na⁺ masih terinaktivasi (gerbang h rendah), jadi stimulus kedua gagal. Berselang 15 ms: " + b.spikes.length + " potensial aksi, kanal Na⁺ sudah pulih."; } }
  ];
  function rheo() { if (RHEO == null) RHEO = C.hhRheobase(50); return RHEO; }
  var RHEO_K = {}; function rheoK(k) { if (RHEO_K[k] == null) { var lo = 0, hi = 20; for (var i = 0; i < 14; i++) { var mid = (lo + hi) / 2; if (C.hhStep(mid, 50, 100, k).spikes.length) hi = mid; else lo = mid; } RHEO_K[k] = hi; } return RHEO_K[k]; }
  function runOf(r) { return C.hhRun({ T: 100, pulses: r.pulses || [{ t0: 10, dur: r.dur, I: r.I }], naPct: r.na, kPct: r.k }); }
  function hhExploreOut() {
    var p = HH.I > 0 ? [{ t0: 10, dur: HH.dur, I: HH.I }] : [], o = C.hhRun({ T: 100, pulses: p, naPct: HH.na, kPct: HH.k }), rate = o.spikes.length > 1 ? Math.round((o.spikes.length - 1) / ((o.spikes[o.spikes.length - 1] - o.spikes[0]) / 1000)) : 0;
    return "<div class='lab-fig'>" + C.hhSvg(o, p, HH.gates) + "</div><div class='lab-ro'><span>Potensial aksi: <b>" + o.spikes.length + "</b></span><span>Puncak: <b>" + f1(o.peak) + " mV</b></span>" + (rate ? "<span>Laju tembak ≈ <b>" + rate + " Hz</b></span>" : "") + "</div>";
  }
  function slider(key, label, min, max, step, unit) { return "<label style='display:block;font-size:13px;margin-top:6px'>" + label + ": <b id='hh-lv-" + key + "'>" + String(HH[key]).replace(".", ",") + "</b> " + unit + "</label><input class='lab-sl' type='range' data-hh='" + key + "' min='" + min + "' max='" + max + "' step='" + step + "' value='" + HH[key] + "'>"; }
  function viewHH() {
    var m = MOD.saraf, e = EXPS[HH.ei % EXPS.length], h = pageHead(m, "Prediksi dulu, baru lihat hasil simulasinya");
    h += "<div class='lab-q' style='margin-top:4px'>Eksperimen " + (HH.ei % EXPS.length + 1) + "/" + EXPS.length + ": " + e.t + "</div><p class='lab-vig' style='font-style:normal'>" + e.sc + "</p>";
    e.opts.forEach(function (op) { var cls = ""; if (HH.pred != null) { if (op.k === e.ans) cls = " ok"; else if (op.k === HH.pred) cls = " bad"; } h += "<button class='lab-opt" + cls + "' data-lab='exp-opt' data-k='" + op.k + "'" + (HH.pred != null ? " disabled" : "") + ">" + op.l + "</button>"; });
    if (HH.pred != null) {
      var o = runOf(e.run), p = e.run.pulses || [{ t0: 10, dur: e.run.dur, I: e.run.I }];
      h += "<div class='lab-fig' style='margin-top:10px'>" + C.hhSvg(o, p, true) + "</div><div class='lab-fb " + (HH.pred === e.ans ? "ok" : "bad") + "'><div class='lab-v'>" + (HH.pred === e.ans ? "✅ Prediksimu tepat" : "❌ Belum tepat") + "</div>" + e.why(o) + "<div class='lab-row'><button class='btn' data-lab='exp-next'>Eksperimen berikutnya ›</button></div></div>";
    }
    h += "<h3 class='lab-sec'>Eksplorasi bebas</h3><p class='lab-vig' style='font-style:normal'>Geser slider dan lihat potensial membran berubah langsung. Stimulus mulai di 10 ms.</p>";
    h += slider("I", "Arus stimulus", 0, 20, 0.1, "µA/cm²") + slider("dur", "Durasi stimulus", 1, 80, 1, "ms") + slider("na", "Konduktansi Na⁺ (0% = TTX)", 0, 100, 5, "%") + slider("k", "Konduktansi K⁺ (70% = blok sebagian)", 70, 100, 5, "%");
    h += "<label style='display:flex;gap:8px;align-items:center;font-size:13px;margin:6px 0'><input type='checkbox' data-hh='gates'" + (HH.gates ? " checked" : "") + "> Tampilkan gerbang m, h, n</label><div id='hh-out'>" + hhExploreOut() + "</div>";
    h += "<div class='lab-row'><button class='btn s' data-lab='chal'>Tantangan: tepat di ambang (rheobase)</button></div><p id='hh-chal' class='lab-vig' style='font-style:normal'>" + (HH.chalMsg || "Setel durasi 50 ms, Na⁺ & K⁺ 100%, lalu cari arus <b>terkecil</b> yang masih memicu potensial aksi (selisih ≤ 0,4). Tekan tombol untuk memeriksa.") + "</p>";
    return h + about(m);
  }

  /* ---- penggerak ---- */
  function inner() { return ST.view === "case" ? viewCase() : ST.view === "saraf" ? viewHH() : viewHome(); }
  function draw(keepScroll) { var el = document.getElementById("lab"); if (el) el.innerHTML = inner(); }
  function finishCase() {
    var k = ST.kase, o = PROG[ST.real], good = k.q.every(function (q, i) { return ST.ans[i] === q.ans; });
    ST.done = true; ST.good = good; o.n++; if (good) { o.ok++; PROG.streak++; if (PROG.streak > PROG.best) PROG.best = PROG.streak; } else PROG.streak = 0; saveProg();
  }
  function onClick(e) {
    var b = e.target && e.target.closest ? e.target.closest("[data-lab]") : null; if (!b || !document.getElementById("lab")) return;
    var a = b.getAttribute("data-lab");
    if (a === "opt") { var qi = +b.getAttribute("data-q"); if (ST.ans[qi] != null || ST.done) return; ST.ans[qi] = b.getAttribute("data-k"); if (answered()) finishCase(); draw(); var fb = document.querySelector("#lab .lab-fb"); if (fb && fb.scrollIntoView) fb.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
    else if (a === "next") { startCase(ST.mod); draw(); window.scrollTo(0, 0); }
    else if (a === "guide") { ST.guide = !ST.guide; draw(); }
    else if (a === "reset") { if (confirm("Hapus semua skor Lab di perangkat ini?")) { PROG = { ekg: { n: 0, ok: 0 }, rontgen: { n: 0, ok: 0 }, retina: { n: 0, ok: 0 }, eeg: { n: 0, ok: 0 }, hh: { exp: {}, chal: 0 }, streak: 0, best: 0 }; saveProg(); draw(); } }
    else if (a === "exp-opt") { if (HH.pred != null) return; var ex = EXPS[HH.ei % EXPS.length]; HH.pred = b.getAttribute("data-k"); PROG.hh.exp[ex.t] = HH.pred === ex.ans ? 1 : 0; saveProg(); draw(); var f2 = document.querySelector("#lab .lab-fb"); if (f2 && f2.scrollIntoView) f2.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
    else if (a === "exp-next") { HH.ei++; HH.pred = null; draw(); }
    else if (a === "chal") {
      var rb = rheo(), spikes = C.hhStep(HH.I, HH.dur, HH.na, HH.k).spikes.length;
      if (HH.dur !== 50 || HH.na !== 100 || HH.k !== 100) HH.chalMsg = "Atur dulu: durasi 50 ms, Na⁺ 100%, K⁺ 100%.";
      else if (!spikes) HH.chalMsg = "Belum memicu potensial aksi — arus " + String(HH.I).replace(".", ",") + " masih di bawah ambang. Naikkan sedikit.";
      else if (HH.I - rb <= 0.4) { HH.chalMsg = "✅ Tepat! Rheobase sebenarnya ≈ " + f1(rb) + " µA/cm²; kamu memilih " + String(HH.I).replace(".", ",") + "."; if (!PROG.hh.chal) { PROG.hh.chal = 1; saveProg(); } }
      else HH.chalMsg = "Sudah memicu potensial aksi, tapi arus " + String(HH.I).replace(".", ",") + " masih jauh di atas ambang. Turunkan hingga potensial aksi hampir hilang.";
      var el = document.getElementById("hh-chal"); if (el) el.innerHTML = HH.chalMsg;
    }
  }
  function onInput(e) {
    var t = e.target, k = t && t.getAttribute ? t.getAttribute("data-hh") : null; if (!k || !document.getElementById("hh-out")) return;
    HH[k] = t.type === "checkbox" ? t.checked : +t.value;
    var lv = document.getElementById("hh-lv-" + k); if (lv) lv.textContent = String(HH[k]).replace(".", ",");
    document.getElementById("hh-out").innerHTML = hhExploreOut();
  }

  window.pLab = function (P) {
    injectCss(); loadProg();
    if (!window.__labBound) { window.__labBound = 1; document.addEventListener("click", onClick); document.addEventListener("input", onInput); }
    var m = P && P[1];
    if (m === "saraf") { ST.view = "saraf"; HH.pred = null; HH.chalMsg = ""; }
    else if (MOD[m] || m === "acak") { ST.n = 0; startCase(m); }
    else ST.view = "home";
    return "<div id='lab'>" + inner() + "</div>";
  };
})();
