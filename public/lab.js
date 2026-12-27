/* ASTERION — LAB BIOMEDIS: tiruan alur 4 demo EmbeddingGemma for Biomedicine.
   Model asli (LiteRT-LM, WebGPU) bisa diaktifkan dengan token Hugging Face; tanpa itu dipakai mode ringan C.embed.
   Gambar tidak pernah diunggah ke server dan hilang saat halaman dimuat ulang. */
(function () {
  "use strict";
  var C = {};
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function unit(v) { var m = 0, n = 0, i; for (i = 0; i < v.length; i++) m += v[i]; m /= v.length || 1; var o = v.map(function (x) { return x - m; }); for (i = 0; i < o.length; i++) n += o[i] * o[i]; n = Math.sqrt(n) || 1; return o.map(function (x) { return x / n; }); }
  C.cos = function (a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  /* embedding tiruan dari piksel RGBA 32x32: pola terang-gelap + warna rata-rata per kotak 4x4 */
  C.embed = function (d) {
    var gray = [], col = [], i, x, y, c;
    for (i = 0; i < d.length; i += 4) gray.push((d[i] + d[i + 1] + d[i + 2]) / 3);
    for (y = 0; y < 4; y++) for (x = 0; x < 4; x++) for (c = 0; c < 3; c++) { var s = 0; for (var j = 0; j < 64; j++) s += d[((y * 8 + (j >> 3)) * 32 + x * 8 + (j & 7)) * 4 + c]; col.push(s / 64); }
    return unit(gray).concat(unit(col).map(function (v) { return v * 0.7; })).map(function (v) { return v / Math.sqrt(1.49); });
  };
  /* klasifikasi: kemiripan ke rata-rata contoh tiap label */
  C.classify = function (vec, samples) {
    var g = {};
    samples.forEach(function (s) { (g[s.label] = g[s.label] || []).push(s.vec); });
    return Object.keys(g).map(function (k) {
      var m = g[k][0].map(function (_, i) { return g[k].reduce(function (a, v) { return a + v[i]; }, 0); }), n = Math.sqrt(C.cos(m, m)) || 1;
      return { label: k, score: C.cos(vec, m) / n };
    }).sort(function (a, b) { return b.score - a.score; });
  };
  /* outlier: jarak tiap petak dari petak rata-rata (tanpa normalisasi, agar warna & kontras terhitung) */
  C.outliers = function (feats) {
    var m = feats[0].map(function (_, i) { return feats.reduce(function (a, f) { return a + f[i]; }, 0) / feats.length; });
    var d = feats.map(function (f) { return Math.sqrt(f.reduce(function (a, v, i) { return a + (v - m[i]) * (v - m[i]); }, 0)); });
    var max = Math.max.apply(null, d) || 1;
    return d.map(function (v) { return v / max; });
  };
  /* pencarian teks BM25 dengan padanan istilah Indonesia-Inggris */
  var SYN = { hipertensi: "hypertension tekanan darah", diabetes: "dm glukosa", demam: "fever", sesak: "dyspnea", pneumonia: "cap", dengue: "dbd", tb: "tuberkulosis", anak: "pediatrik" };
  function words(s) { return String(s).toLowerCase().match(/[a-z0-9]+/g) || []; }
  function expand(q) { var w = words(q); Object.keys(SYN).forEach(function (k) { var a = [k].concat(words(SYN[k])); if (w.indexOf(k) >= 0) w = w.concat(a); }); return w.filter(function (x, i) { return x.length > 1 && w.indexOf(x) === i && !/^(dan|yang|pada|apa|bagaimana|untuk|dengan|di|ke)$/.test(x); }); }
  C.search = function (q, docs) {
    var T = docs.map(function (d) { return words(d.title + " " + d.text); }), N = T.length, avg = T.reduce(function (a, t) { return a + t.length; }, 0) / (N || 1), Q = expand(q);
    return docs.map(function (d, i) {
      var s = 0; Q.forEach(function (w) { var f = T[i].filter(function (x) { return x === w; }).length; if (!f) return; var df = T.filter(function (t) { return t.indexOf(w) >= 0; }).length; s += Math.log(1 + (N - df + 0.5) / (df + 0.5)) * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * T[i].length / avg)); });
      return { doc: d, score: s, terms: Q };
    }).filter(function (r) { return r.score > 0; }).sort(function (a, b) { return b.score - a.score; });
  };
  C.mark = function (text, terms) { return esc(text).replace(/[A-Za-z0-9]+/g, function (w) { return terms.indexOf(w.toLowerCase()) >= 0 ? "<mark>" + w + "</mark>" : w; }); };

  var DOCS = [
    { title: "Hipertensi dewasa", text: "Diagnosis hipertensi ditegakkan dari pengukuran tekanan darah berulang pada kunjungan berbeda. Perubahan gaya hidup dianjurkan untuk semua pasien. Obat lini pertama meliputi ACE inhibitor, ARB, calcium channel blocker, dan diuretik tiazid." },
    { title: "Diabetes melitus tipe 2", text: "Diagnosis diabetes memakai HbA1c 6,5% atau lebih, glukosa puasa 126 mg/dL atau lebih, atau glukosa 2 jam TTGO 200 mg/dL atau lebih. Metformin lazim menjadi terapi awal bila fungsi ginjal memadai." },
    { title: "Demam dengue", text: "Dengue ditandai demam mendadak, nyeri kepala, dan mialgia. Tanda bahaya meliputi nyeri perut hebat, muntah persisten, perdarahan mukosa, dan hematokrit naik disertai trombosit turun. Fase kritis sering terjadi saat demam mereda." },
    { title: "Tuberkulosis paru", text: "Batuk dua minggu atau lebih perlu dievaluasi untuk tuberkulosis. Tes cepat molekuler dahak adalah pemeriksaan awal pilihan. Terapi standar TB sensitif obat memakai rifampisin, isoniazid, pirazinamid, dan etambutol pada fase intensif." },
    { title: "Pneumonia komunitas", text: "Pneumonia dicurigai bila ada demam, batuk, sesak, dan infiltrat baru pada foto toraks. Derajat keparahan dapat dinilai dengan CURB-65 untuk menentukan rawat jalan atau rawat inap." }
  ];
  var PRESET = ["Kapan hipertensi didiagnosis?", "Tanda bahaya dengue", "Terapi awal diabetes", "Pemeriksaan batuk lama TB"];
  var MODS = { cxr: ["Klasifikasi rontgen dada", "Beri contoh berlabel, lalu nilai foto baru"], kasus: ["Cari kasus mirip", "Rontgen, mammografi atau foto kulit, dicari lewat gambar atau teks"], pedoman: ["Cari pedoman klinis", "Temukan bagian yang relevan dan lihat sorotannya"], patologi: ["Patologi digital", "Temukan petak slide yang tampak menyimpang"] };
  var S = { view: "", cxr: [], q: null, thr: 0.3, label: "Normal", cases: [], cq: null, text: "", query: "", own: [], open: null, tiles: [], thrP: 0.6, engine: null, token: "", status: "", loading: false, zero: "Normal chest X-ray, Pneumonia, Pleural effusion", zres: null, hits: null };
  C.state = S;
  var REPO = "litert-community/embeddinggemma-biomed-text-vision-440m-litert-lm";
  var LIB = "https://cdn.jsdelivr.net/npm/@litert-lm/core@0.21.0/+esm";
  async function emb(x) { return (await S.engine.computeEmbedding(x, { normalize: true })).embedding; }
  var qText = function (q) { return emb("task: search result | query: " + q.trim()); };
  function say(m) { S.status = m; draw(); }
  function fail(e) { S.loading = false; say("Gagal: " + (e && e.message || e)); }
  async function loadModel(file) {
    if (S.loading) return;
    if (!navigator.gpu) return say("Peramban ini belum mendukung WebGPU. Coba Chrome terbaru di laptop.");
    if (!file && !S.token.trim()) return say("Isi token Hugging Face, atau pilih file model.");
    var step = "memuat pustaka dari cdn.jsdelivr.net";
    S.loading = true; say(file ? "Membaca file model, jangan tutup halaman..." : "Mengunduh model (sekitar 390 MB), jangan tutup halaman...");
    try {
      var L = await import(LIB);
      step = file ? "menyiapkan model (mesin dari cdn.jsdelivr.net)" : "mengunduh model dari huggingface.co";
      S.engine = await L.EmbeddingEngine.create({ model: file || { url: "hf://" + REPO, accessToken: S.token.trim() }, visionBackend: L.Backend.GPU });
      S.cxr = []; S.q = S.cq = S.zres = S.hits = S.open = null; S.cases = []; S.tiles = []; S.query = "";
      S.loading = false; say("Model asli aktif. Arsip mode ringan dikosongkan.");
    } catch (e) { fail(new Error("saat " + step + ": " + (e && e.message || e) + (file ? "" : ". Coba cara file di bawah token."))); }
  }
  async function zeroShot() {
    if (!S.engine || !S.q) return;
    try {
      var out = [], names = S.zero.split(",").map(function (x) { return x.trim(); }).filter(Boolean);
      for (var i = 0; i < names.length; i++) out.push({ label: names[i], score: C.cos(S.q.vec, await qText(names[i])) });
      S.zres = out.sort(function (a, b) { return b.score - a.score; }); draw();
    } catch (e) { fail(e); }
  }
  async function search() {
    S.hits = null;
    if (!S.engine || !S.query.trim()) return draw();
    try {
      var q = S.query, v = await qText(q), docs = S.view === "kasus" ? S.cases : S.own.concat(DOCS), out = [];
      for (var i = 0; i < docs.length; i++) { var d = docs[i]; if (S.view !== "kasus" && !d.vec) d.vec = await emb("title: " + d.title + " | text: " + d.text); out.push({ doc: d, score: C.cos(v, d.vec), terms: (q.toLowerCase().match(/[a-z0-9]{3,}/g) || []) }); }
      if (q === S.query) { S.hits = out.sort(function (a, b) { return b.score - a.score; }); draw(); }
    } catch (e) { fail(e); }
  }
  function panel() {
    if (S.engine) return "<p>Mesin: EmbeddingGemma for Biomedicine 440M, berjalan di perangkatmu.</p>";
    return "<div class='lb-box'>Mesin sekarang: mode ringan (bukan AI). Untuk model asli: <a href='https://huggingface.co/" + REPO + "' target='_blank' rel='noopener'>setujui syaratnya di Hugging Face</a>, lalu <a href='https://huggingface.co/settings/tokens' target='_blank' rel='noopener'>buat token Read</a>.<div class='lb-row'><input type='password' data-set='token' value='" + esc(S.token) + "' placeholder='hf_...' autocomplete='off' aria-label='Token Hugging Face'><button class='btn s sm' data-load='1'>Aktifkan model asli</button></div>Gagal mengunduh? <a href='https://huggingface.co/" + REPO + "/tree/main' target='_blank' rel='noopener'>Unduh sendiri file .litertlm</a> (440m, tanpa nama chip), lalu pilih di sini. Cara ini tidak perlu token.<div class='lb-row'><label class='btn s sm'>Pilih file model<input type='file' accept='.litertlm' hidden data-model='1'></label></div></div>";
  }

  var CSS = ".lb{max-width:680px}.lb h2{margin:0 0 4px;font-size:20px}.lb p{font-size:13px;color:var(--mut);line-height:1.55}.lb a{color:var(--gold)}.lb-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0;font-size:13px}" +
    ".lb-box{display:block;padding:12px 0;border-top:1px solid var(--line);color:inherit;text-decoration:none;font-size:14px;line-height:1.55}a.lb-box b{display:block;color:inherit}.lb input[type=text],.lb textarea{width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid var(--line);background:transparent;color:inherit;font:inherit}" +
    ".lb-th{display:inline-block;width:104px;vertical-align:top;font-size:12px;word-break:break-word}.lb-th img{width:104px;height:104px;object-fit:cover;border-radius:10px;display:block}.lb-grid{display:grid;grid-template-columns:repeat(8,1fr);gap:2px}.lb-grid button{padding:0;border:2px solid transparent;background:none;cursor:pointer;line-height:0;position:relative}.lb-grid img{width:100%}.lb-grid .hi{border-color:#f87171}.lb-grid span{position:absolute;left:1px;top:1px;background:#000a;color:#fff;font-size:9px;line-height:1.3}";
  function file(k, many, text) { return "<label class='btn s sm'>" + text + "<input type='file' accept='image/*' hidden data-file='" + k + "'" + (many ? " multiple" : "") + "></label>"; }
  function thumb(s, cap) { return "<span class='lb-th'><img src='" + s.src + "' alt=''>" + esc(cap) + "</span>"; }
  function range(k, v) { return "<label class='lb-row'>Ambang " + Math.round(v * 100) + "%<input type='range' min='0' max='100' value='" + Math.round(v * 100) + "' data-set='" + k + "'></label>"; }
  var V = {
    "": function () { return "<p>Empat percobaan yang meniru demo EmbeddingGemma for Biomedicine dari Google DeepMind.</p>" + Object.keys(MODS).map(function (k) { return "<a class='lb-box' href='#/lab/" + k + "'><b>" + MODS[k][0] + "</b>" + MODS[k][1] + "</a>"; }).join("") + "<p><a href='https://blog.google/innovation-and-ai/technology/health/embeddinggemma-biomed/' target='_blank' rel='noopener'>Coba demo asli di blog Google</a></p>"; },
    cxr: function () {
      var h = "<p>1. Isi nama label, lalu tambahkan contoh. Perlu minimal 2 label.</p><input type='text' value='" + esc(S.label) + "' data-set='label' aria-label='Nama label'><div class='lb-row'>" + file("cxr", 1, "Tambah contoh") + "</div>" + S.cxr.map(function (s) { return thumb(s, s.label); }).join("");
      var n = new Set(S.cxr.map(function (s) { return s.label; })).size;
      h += "<p>2. Pilih foto yang mau dinilai.</p><div class='lb-row'>" + file("q", 0, "Pilih foto") + "</div>";
      if (S.q) { h += thumb(S.q, "Foto uji"); if (n < 2) h += "<p>Tambahkan contoh sampai ada 2 label.</p>"; else h += C.classify(S.q.vec, S.cxr).map(function (r) { return "<div class='lb-box'>" + esc(r.label) + ": kemiripan " + Math.round(r.score * 100) + "% " + (r.score >= S.thr ? "(lewat ambang)" : "(di bawah ambang)") + "</div>"; }).join("") + range("thr", S.thr); }
      if (S.engine && S.q) h += "<p>Atau cocokkan langsung dengan teks (Inggris, pisahkan koma), tanpa contoh:</p><input type='text' data-set='zero' value='" + esc(S.zero) + "'><div class='lb-row'><button class='btn s sm' data-zero='1'>Cocokkan teks</button></div>" + (S.zres || []).map(function (r) { return "<div class='lb-box'>" + esc(r.label) + ": skor " + r.score.toFixed(3) + "</div>"; }).join("");
      return h;
    },
    kasus: function () {
      var h = "<p>Isi catatan kasus, lalu tambahkan gambarnya ke arsip.</p><input type='text' value='" + esc(S.text) + "' data-set='text' placeholder='mis. mammografi, massa spikulata'><div class='lb-row'>" + file("cases", 1, "Tambah ke arsip") + file("cq", 0, "Cari dengan gambar") + "</div><input type='text' value='" + esc(S.query) + "' data-set='query' placeholder='Atau cari lewat teks, lalu tekan Enter'>";
      var list = S.cases.map(function (c) { return { c: c, cap: c.title }; });
      if (S.cq) list = S.cases.map(function (c) { var s = C.cos(S.cq.vec, c.vec); return { c: c, s: s, cap: Math.round(s * 100) + "% " + c.title }; }).sort(function (a, b) { return b.s - a.s; });
      else if (S.query) list = (S.engine ? S.hits || [] : C.search(S.query, S.cases)).map(function (r) { return { c: r.doc, cap: r.doc.title }; });
      if (S.cq) h += "<p>Gambar pencari:</p>" + thumb(S.cq, "") + "<p>Hasil, paling mirip dulu:</p>";
      return h + "<div>" + (list.map(function (x) { return thumb(x.c, x.cap); }).join("") || "<p>Belum ada kasus yang cocok di arsip.</p>") + "</div>";
    },
    pedoman: function () {
      var docs = S.own.concat(DOCS), h = "<p>Teks bawaan hanya contoh ringkas untuk belajar, bukan pedoman resmi.</p><input type='text' value='" + esc(S.query) + "' data-set='query' placeholder='Tulis pertanyaan klinis, lalu tekan Enter'><div class='lb-row'>" + PRESET.map(function (p) { return "<button class='btn s sm' data-q='" + esc(p) + "'>" + esc(p) + "</button>"; }).join("") + "</div>";
      var res = S.query ? (S.engine ? S.hits || [] : C.search(S.query, docs)).slice(0, 4) : [];
      if (S.query && !res.length && !(S.engine && !S.hits)) h += "<p>Tidak ada bagian yang cocok. Coba kata kunci lain.</p>";
      h += res.map(function (r) { return "<div class='lb-box'><b>" + esc(r.doc.title) + "</b><br>" + C.mark(r.doc.text, r.terms) + "</div>"; }).join("");
      return h + "<p>Tambah dokumenmu (satu paragraf = satu bagian):</p><textarea rows='4' id='lb-own' aria-label='Teks dokumen'></textarea><div class='lb-row'><button class='btn s sm' data-add='1'>Tambahkan dokumen</button>" + S.own.length + " bagian tambahan</div>";
    },
    patologi: function () {
      var h = "<p>Unggah gambar slide. Petak bertanda merah paling berbeda dari rata-rata. Ketuk petak untuk melihat petak yang serupa.</p><div class='lb-row'>" + file("slide", 0, "Pilih slide") + "</div>";
      if (!S.tiles.length) return h;
      var sel = S.tiles[S.open];
      return h + range("thrP", S.thrP) + "<p>" + S.tiles.filter(function (t) { return t.out >= S.thrP; }).length + " dari 64 petak di atas ambang.</p><div class='lb-grid'>" + S.tiles.map(function (t, i) { var sim = sel ? Math.round(C.cos(sel.vec, t.vec) * 100) : null; return "<button data-tile='" + i + "' class='" + (t.out >= S.thrP ? "hi" : "") + "' aria-label='Petak " + (i + 1) + "'><img src='" + t.src + "' alt=''>" + (sel ? "<span>" + sim + "</span>" : "") + "</button>"; }).join("") + "</div>";
    }
  };
  function inner() { return (S.view ? "<p><a href='#/lab'>Kembali ke Lab</a></p><h2>" + MODS[S.view][0] + "</h2>" : "<h2>Lab Biomedis</h2>") + panel() + (S.status ? "<p role='status'>" + esc(S.status) + "</p>" : "") + V[S.view]() + "<p>Tiruan untuk belajar, bukan alat diagnosis. Skor hanya kemiripan, bukan peluang penyakit. Gambar tetap di perangkatmu; jangan pakai data yang memuat identitas pasien.</p>"; }
  function draw() { var el = document.getElementById("lab"); if (el) el.innerHTML = inner(); }

  function load(f) { return new Promise(function (ok, no) { var u = URL.createObjectURL(f), im = new Image(); im.onload = function () { URL.revokeObjectURL(u); ok(im); }; im.onerror = function () { URL.revokeObjectURL(u); no(f); }; im.src = u; }); }
  function cut(im, sx, sy, sw, sh, size) { var c = document.createElement("canvas"); c.width = c.height = size; var g = c.getContext("2d"); g.drawImage(im, sx, sy, sw, sh, 0, 0, size, size); var s = document.createElement("canvas"); s.width = s.height = 32; var h = s.getContext("2d"); h.drawImage(c, 0, 0, 32, 32); var d = h.getImageData(0, 0, 32, 32).data; return { src: c.toDataURL("image/jpeg", 0.8), vec: C.embed(d), px: d }; }
  function stats(d) { var m = [0, 0, 0], v = 0, n = d.length / 4, i; for (i = 0; i < d.length; i += 4) { m[0] += d[i]; m[1] += d[i + 1]; m[2] += d[i + 2]; } m = m.map(function (x) { return x / n; }); for (i = 0; i < d.length; i += 4) v += Math.pow(d[i] - m[0], 2); return m.concat(Math.sqrt(v / n)); }
  async function real(s) { if (S.engine) s.vec = await emb(await (await fetch(s.src)).blob()); return s; }
  async function onFiles(k, files) {
    var label = S.label.trim() || "Tanpa label", note = S.text.trim();
    try {
      for (var f = 0; f < files.length; f++) {
        var im = await load(files[f]).catch(function () { throw new Error("gambar tidak bisa dibaca, pakai JPG, PNG, atau WebP"); }), W = im.naturalWidth, H = im.naturalHeight;
        if (k === "slide") {
          var tiles = [];
          for (var i = 0; i < 64; i++) { if (S.engine && i % 8 === 0) say("Memproses petak " + (i + 1) + " dari 64..."); tiles.push(await real(cut(im, (i % 8) * W / 8, (i >> 3) * H / 8, W / 8, H / 8, 224))); }
          var o = C.outliers(tiles.map(function (t) { return S.engine ? t.vec : stats(t.px); })); tiles.forEach(function (t, i) { t.out = o[i]; }); S.tiles = tiles; S.open = null; continue;
        }
        if (S.engine) say("Memproses gambar...");
        var s = await real(cut(im, 0, 0, W, H, 448));
        if (k === "cxr") { s.label = label; S.cxr.push(s); } else if (k === "q") { S.q = s; S.zres = null; } else if (k === "cq") { S.cq = s; S.query = ""; } else { s.title = note || files[f].name; s.text = ""; S.cases.push(s); }
      }
      say("");
    } catch (e) { fail(e); }
  }
  function on(type, fn) { document.addEventListener(type, function (e) { if (document.getElementById("lab") && e.target && e.target.getAttribute) fn(e.target, e); }); }
  function bind() {
    on("change", function (t) { var f = t.getAttribute("data-file"), k = t.getAttribute("data-set"); if (t.getAttribute("data-model")) { if (t.files[0]) loadModel(t.files[0]); } else if (f) onFiles(f, Array.prototype.slice.call(t.files)); else if (k === "thr" || k === "thrP") { S[k] = t.value / 100; draw(); } else if (k === "query") { S.query = t.value; S.cq = null; search(); } });
    on("input", function (t) { var k = t.getAttribute("data-set"); if (k === "label" || k === "text" || k === "token" || k === "zero") S[k] = t.value; });
    on("click", function (t) {
      var b = t.closest("[data-q],[data-add],[data-tile],[data-load],[data-zero]"); if (!b) return;
      if (b.hasAttribute("data-load")) return loadModel();
      if (b.hasAttribute("data-zero")) return zeroShot();
      if (b.hasAttribute("data-q")) { S.query = b.getAttribute("data-q"); return search(); }
      else if (b.hasAttribute("data-tile")) S.open = +b.getAttribute("data-tile");
      else document.getElementById("lb-own").value.split(/\n\s*\n/).forEach(function (p) { if (p.trim()) S.own.push({ title: "Dokumenmu, bagian " + (S.own.length + 1), text: p.trim() }); });
      draw();
    });
  }
  window.LAB_CORE = C;
  window.pLab = function (P) {
    if (!document.getElementById("lab-css")) { var st = document.createElement("style"); st.id = "lab-css"; st.textContent = CSS; document.head.appendChild(st); }
    if (!window.__labBound) { window.__labBound = 1; bind(); }
    var v = P && MODS.hasOwnProperty(P[1]) ? P[1] : "";
    if (v !== S.view) { S.view = v; S.query = ""; S.cq = S.hits = null; }
    return "<div id='lab' class='lb'>" + inner() + "</div>";
  };
})();
