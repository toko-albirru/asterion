/* ASTERION — PARASITOLOGI (halaman mahasiswa). Dimuat setelah farmako.js; memakai $, esc, api, S, toast, skel milik index.html
   dan kelas CSS .fm-* yang disuntikkan farmako.js. Semua isi berasal dari /api/parasito (CDC DPDx, CDC Parasites, NCBI Taxonomy). Tanpa kuis. */
(function () {
  "use strict";
  var P0 = { route: 0, meta: null, sg: {}, cmp: [], q: "", grp: "", pg: 0 };
  var g = function (i) { return document.getElementById(i); };
  var papi = function (p, o) { return api("parasito/" + p, o); };
  var setP = function (h) { var e = g("ps"); if (e) e.innerHTML = h; };
  var alive = function (k) { return P0.route === k && g("ps"); };
  var NA = "<span class='fm-na'>Data belum tersedia.</span>";
  var fdate = function (t) { return t ? new Date(t).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "—"; };
  var ICON = { protozoa: "🦠", nematoda: "🪱", cestoda: "🎗️", trematoda: "🐛", acantho: "🧬", arthropoda: "🦟", fungi: "🍄", other: "🔬" };
  var DISC = "<div class='fm-disc'>ⓘ Fitur ini adalah <b>sarana edukasi</b> dan bukan pengganti penilaian klinis. Isi berasal dari sumber publik (CDC, NCBI) yang disinkronkan dan dipublikasikan admin; teks CDC berbahasa Inggris dan ditampilkan apa adanya. Untuk pengobatan, ikuti pedoman terbaru dan keputusan dokter.</div>";
  var meta = async function () { if (!P0.meta) { var r = await papi("meta"); if (r.ok) P0.meta = r.j; } return P0.meta || { fields: {}, groups: {}, status: {}, sources: {} }; };
  var srcTag = function (s, url) { var n = (P0.meta.sources[s] || {}).name || s || "—"; return url ? "<a class='tag fm-src' target='_blank' rel='noopener noreferrer' href='" + esc(url) + "'>" + esc(n) + " ↗</a>" : "<span class='tag fm-src'>" + esc(n) + "</span>"; };
  window.PS = { api: papi, meta: meta, P0: P0, srcTag: srcTag, fdate: fdate };

  // teks sederhana: paragraf, "- " daftar, "a | b" tabel, **tebal** (selalu di-escape dulu)
  function md(s) {
    var L = String(s || "").replace(/\r/g, "").split("\n"), out = [], i = 0, inl = function (x) { return esc(x).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"); };
    var isLi = function (l) { return /^\s*-\s+/.test(l); }, isRow = function (l) { return l != null && l.indexOf(" | ") >= 0; };
    while (i < L.length) {
      var l = L[i]; if (!l.trim()) { i++; continue; }
      if (isLi(l)) { var li = []; while (i < L.length && isLi(L[i])) { li.push("<li>" + inl(L[i].replace(/^\s*-\s+/, "")) + "</li>"); i++; } out.push("<ul>" + li.join("") + "</ul>"); continue; }
      if (isRow(l)) { var rows = []; while (i < L.length && isRow(L[i])) { rows.push(L[i].split(" | ")); i++; } out.push("<div class='fm-tw'><table class='fm-tb'>" + rows.map(function (r, k) { return "<tr>" + r.map(function (c) { return (k ? "<td>" : "<th>") + inl(c) + (k ? "</td>" : "</th>"); }).join("") + "</tr>"; }).join("") + "</table></div>"); continue; }
      out.push("<p>" + inl(l) + "</p>"); i++;
    }
    return out.join("");
  }

  /* ---------- pencarian dengan saran ---------- */
  function sgRender(inp, st) {
    var w = inp.parentNode, b = w.querySelector(".fm-sg"); if (!b) { b = document.createElement("div"); b.className = "fm-sg g"; w.appendChild(b); }
    b.hidden = false;
    if (!st.items.length) { b.innerHTML = "<div class='fm-msg'>" + (st.loading ? "⏳ Mencari…" : "Tidak ada hasil. Pencarian hanya mencakup data yang sudah dipublikasikan.") + "</div>"; return; }
    b.innerHTML = st.items.map(function (it) { return "<a class='fm-it' href='#/parasito/lihat/" + it.id + "'><span class='ic'>🔬</span><span class='tx'><b>" + esc(it.name) + "</b><small>" + esc([it.matched ? "dikenal juga sebagai " + it.matched : "", it.sub].filter(Boolean).join(" · ")) + "</small></span></a>"; }).join("");
  }
  var tm = 0;
  document.addEventListener("input", function (e) {
    var inp = e.target; if (!inp || inp.id !== "psQ") return; var st = P0.sg.q = P0.sg.q || { items: [], seq: 0 }, q = inp.value.trim(); clearTimeout(tm);
    if (!q) { var b0 = inp.parentNode.querySelector(".fm-sg"); if (b0) b0.hidden = true; return; }
    st.loading = true; sgRender(inp, st);
    tm = setTimeout(async function () { var my = ++st.seq, r = await papi("suggest?q=" + encodeURIComponent(q) + (inp.dataset.adm ? "&adm=1" : "")); if (my !== st.seq) return; st.loading = false; st.items = r.ok ? r.j.items || [] : []; sgRender(inp, st); }, 180);
  });
  document.addEventListener("keydown", function (e) { if (e.target && e.target.id === "psQ" && e.key === "Enter" && e.target.value.trim()) { e.preventDefault(); location.hash = "#/parasito/daftar/cari/" + encodeURIComponent(e.target.value.trim()); } });
  document.addEventListener("click", function (e) { if (!e.target.closest || !g("ps")) return; if (!e.target.closest(".fm-sgw")) { var b = document.querySelector("#ps .fm-sg"); if (b) b.hidden = true; } });
  var searchBox = function (ph) { return "<div class='fm-sgw'><input id='psQ' class='in' type='search' autocomplete='off' placeholder='" + esc(ph) + "'></div>"; };

  /* ---------- router ---------- */
  window.pParasito = function (P) { var k = ++P0.route; setTimeout(function () { route(P, k); }, 0); return "<div id='ps'>" + skel(4) + "</div>"; };
  async function route(P, k) {
    var s = P[1] || ""; await meta();
    try {
      if (s === "") return await home(k);
      if (s === "daftar") return await list(k, P[2] === "cari" ? decodeURIComponent(P[3] || "") : "", P[2] && P[2] !== "cari" ? P[2] : "");
      if (s === "lihat") return await entryPage(+P[2], k);
      if (s === "banding") return await comparePage(+P[2], +P[3], k);
      if (s === "tersimpan") return await savedPage(k);
      if (s === "admin") { if (!S.admin) { location.hash = "#/parasito"; return; } return await loadAdmin(P, k); }
      location.hash = "#/parasito";
    } catch (e) { if (e !== 0 && alive(k)) setP("<div class='pn g empty'>Terjadi kesalahan: " + esc(e.message || e) + "</div>"); }
  }
  function loadAdmin(P, k) {
    return new Promise(function (res, rej) {
      var go = function () { if (alive(k)) window.PSAdmin(P, k, { set: setP, alive: alive }).then(res, rej); else res(); };
      if (window.PSAdmin) return go();
      var s = document.createElement("script"); s.src = "parasito-admin.js?v=1"; s.onload = go; s.onerror = function () { rej(new Error("parasito-admin.js tidak ditemukan")); }; document.head.appendChild(s);
    });
  }
  var grpChip = function (gk, n, on) { return "<a class='chip g" + (on ? " on" : "") + "' href='#/parasito/daftar/" + gk + "'>" + (ICON[gk] || "🔬") + " " + esc(P0.meta.groups[gk] || "Belum dikelompokkan") + " (" + n + ")</a>"; };

  async function home(k) {
    var r = await papi("home"); if (!alive(k)) return; if (!r.ok) return setP("<div class='pn g empty'>" + esc((r.j && r.j.err) || "Gagal memuat") + "</div>");
    var j = r.j, h = "<div class='fm-hero g'><h1>🪱 Parasitologi</h1><p>Referensi parasit dan penyakit parasit: agen penyebab, siklus hidup, gambaran klinis, morfologi, diagnosis laboratorium, terapi, dan pencegahan — bersumber dari CDC dan NCBI.</p></div><div class='pn g' style='margin-top:0'>" + searchBox("Cari parasit atau penyakit… (mis. “Giardia”, “malaria”, “hookworm”)") + "</div>";
    if (!j.total) h += "<div class='pn g empty'>Belum ada data parasitologi yang dipublikasikan.<br><small>" + (S.admin ? "Impor dari CDC di <a style='color:var(--gold)' href='#/parasito/admin/sinkron'>Panel Admin</a>, lalu publikasikan." : "Data sedang disiapkan admin.") + "</small></div>";
    h += "<div class='sec'>KELOMPOK PARASIT</div><div class='fm-chips'>" + j.groups.map(function (x) { return grpChip(x.grp || "none", x.n, false); }).join("") + "</div>";
    h += "<div class='fm-row'><a class='btn' href='#/parasito/daftar'>📚 Semua parasit (" + j.total + ")</a><a class='btn s' href='#/parasito/tersimpan'>★ Tersimpan</a></div>";
    if (j.recent.length) h += "<div class='sec'>TERAKHIR DIBUKA</div><div class='fm-chips'>" + j.recent.map(function (x) { return "<a class='chip g' href='#/parasito/lihat/" + x.id + "'>" + (ICON[x.grp] || "🔬") + " " + esc(x.name) + "</a>"; }).join("") + "</div>";
    if (j.saved.length) h += "<div class='sec'>TERSIMPAN</div><div class='fm-chips'>" + j.saved.map(function (x) { return "<a class='chip g' href='#/parasito/lihat/" + x.id + "'>★ " + esc(x.name) + "</a>"; }).join("") + "</div>";
    h += DISC; if (S.admin) h += "<div class='fm-row'><a class='btn s' href='#/parasito/admin'>🛠️ Panel Admin Parasitologi</a></div>";
    setP(h);
  }

  async function list(k, q, grp) {
    var pg = P0.pg = 0, r = await papi("list?q=" + encodeURIComponent(q) + "&grp=" + encodeURIComponent(grp) + "&pg=" + pg); if (!alive(k)) return; if (!r.ok) return setP("<div class='pn g empty'>" + esc((r.j && r.j.err) || "Gagal memuat") + "</div>");
    var j = r.j, h = "<h2 style='font-size:18px'>📚 " + (grp ? esc(P0.meta.groups[grp] || "Belum dikelompokkan") : q ? "Hasil: “" + esc(q) + "”" : "Semua parasit") + "</h2><div class='pn g' style='margin-top:6px'>" + searchBox("Cari nama parasit/penyakit…") + "</div>";
    h += "<div class='fm-chips'><a class='chip g" + (!grp ? " on" : "") + "' href='#/parasito/daftar'>Semua</a>" + j.groups.map(function (x) { return grpChip(x.grp || "none", x.n, (x.grp || "none") === grp); }).join("") + "</div>";
    h += j.rows.length ? j.rows.map(function (d) { return "<a class='fm-card g' href='#/parasito/lihat/" + d.id + "'><div class='fm-top'><div><b>" + (ICON[d.grp] || "🔬") + " " + esc(d.name) + "</b><small>" + esc([P0.meta.groups[d.grp] || "", d.organisms.join(", ")].filter(Boolean).join(" · ")) + (d.summary ? "<br>" + esc(d.summary) : "") + "</small></div></div></a>"; }).join("") : "<div class='pn g empty'>Tidak ada data yang cocok.</div>";
    if (j.total > j.rows.length) h += "<div class='hint'>Menampilkan " + j.rows.length + " dari " + j.total + ". Persempit dengan kelompok atau kata kunci.</div>";
    setP(h + "<div class='fm-row' style='margin-top:12px'><a class='btn s' href='#/parasito'>‹ Beranda</a></div>");
  }

  async function entryPage(id, k) {
    var r = await papi("entry/" + id); if (!alive(k)) return; if (!r.ok) return setP("<div class='pn g empty'>" + esc((r.j && r.j.err) || "Tidak ditemukan") + "</div><div class='fm-row'><a class='btn s' href='#/parasito'>‹ Kembali</a></div>");
    var j = r.j, e = j.entry, F = P0.meta.fields, org = j.names.filter(function (n) { return n.kind === "organism"; }), oth = j.names.filter(function (n) { return n.kind !== "organism" && n.name.toLowerCase() !== e.name.toLowerCase(); }), seen = {};
    var uq = function (a) { return a.filter(function (n) { var x = n.name.toLowerCase(); if (seen[x]) return false; seen[x] = 1; return true; }); };
    var h = "<div class='fm-crumb'><a href='#/parasito'>Parasitologi</a>" + (e.grp ? " › <a href='#/parasito/daftar/" + e.grp + "'>" + esc(P0.meta.groups[e.grp]) + "</a>" : "") + "</div>";
    h += "<div class='fm-hero g' style='text-align:left'><div class='fm-x'><h1 style='margin:0;font-size:clamp(20px,6vw,30px)'>" + (ICON[e.grp] || "🔬") + " " + esc(e.name) + "</h1><span class='sp'></span><button class='fm-star' data-psbm='" + e.id + "' aria-label='Simpan'>" + (j.bookmarked ? "★" : "☆") + "</button></div>" + (e.summary ? "<p style='margin:8px 0 0'>" + esc(e.summary) + "</p>" : "") + "</div>";
    h += "<div class='fm-sec g'><h3>Nama & identitas</h3><div class='fm-kv'><b>Kelompok</b><div>" + esc(P0.meta.groups[e.grp] || "—") + "</div><b>Organisme</b><div>" + (org.length ? uq(org).map(function (n) { return "<i>" + esc(n.name) + "</i>"; }).join(", ") : NA) + "</div>" + (uq(oth).length ? "<b>Nama lain</b><div>" + uq(oth).slice(0, 14).map(function (n) { return esc(n.name); }).join(", ") + "</div>" : "") + (e.taxon_id ? "<b>NCBI TaxID</b><div>" + esc(e.taxon_id) + "</div>" : "") + "</div></div>";
    var by = {}; j.facts.forEach(function (f) { (by[f.field] = by[f.field] || []).push(f); });
    var keys = Object.keys(F).filter(function (x) { return by[x]; });
    if (keys.length > 3) h += "<div class='fm-chips'>" + keys.map(function (x) { return "<a class='chip g' data-pjump='pss-" + x + "'>" + esc(F[x]) + "</a>"; }).join("") + "</div>";
    if (!keys.length) h += "<div class='pn g empty'>Belum ada isi untuk data ini.</div>";
    keys.forEach(function (f) {
      h += "<div class='fm-sec g' id='pss-" + f + "'><h3>" + esc(F[f]) + "</h3>" + by[f].map(function (x) { return "<div class='fm-fact'><div>" + srcTag(x.src, x.sid) + "<span class='hint' style='margin:0'>" + (x.reviewed ? "ditinjau CDC " + esc(x.reviewed) + " · " : "") + "disinkron " + fdate(x.updated) + "</span></div><div class='fm-v fm-md'>" + md(x.value) + "</div></div>"; }).join("") + "</div>";
      if (f === "treatment" && j.drugs.length) h += "<div class='fm-sec g'><h3>Obat yang disebut (Pustaka Farmakologi)</h3><div class='fm-chips'>" + j.drugs.map(function (d) { return "<a class='chip g' href='#/farmako/obat/" + d.id + "'>💊 " + esc(d.name) + "</a>"; }).join("") + "</div><div class='hint'>Tautan otomatis berdasarkan nama obat yang muncul di teks terapi.</div></div>";
    });
    var links = [["Halaman DPDx", e.dpdx_url], ["Halaman CDC", e.cdc_url], ["Panduan klinis CDC", e.hcp_url]].filter(function (x) { return x[1]; });
    if (links.length) h += "<div class='fm-sec g'><h3>Sumber asli</h3><div class='fm-chips'>" + links.map(function (x) { return "<a class='chip g' target='_blank' rel='noopener noreferrer' href='" + esc(x[1]) + "'>" + esc(x[0]) + " ↗</a>"; }).join("") + "</div><div class='hint'>Konten CDC berstatus domain publik; ditampilkan dengan menyebut sumber. Gambar mikroskopis tersedia di halaman DPDx.</div></div>";
    if (j.same.length) h += "<div class='fm-sec g'><h3>Satu kelompok</h3>" + j.same.map(function (x) { return "<a class='chip g' style='display:inline-block;margin:2px' href='#/parasito/lihat/" + x.id + "'>" + esc(x.name) + "</a><button class='fm-cmpb' data-pscmp='" + e.id + "," + x.id + "' title='Bandingkan' style='border:0;background:none;color:var(--gold);cursor:pointer'>⇄</button>"; }).join("") + "</div>";
    setP(h + DISC + "<div class='fm-row'><a class='btn s' href='#/parasito'>‹ Beranda</a></div>");
  }
  document.addEventListener("click", async function (e) {
    var t = e.target.closest && e.target.closest("[data-psbm],[data-pjump],[data-pscmp]"); if (!t || !g("ps")) return;
    if (t.dataset.pjump) { var el = g(t.dataset.pjump); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (t.dataset.pscmp) { var p = t.dataset.pscmp.split(","); location.hash = "#/parasito/banding/" + p[0] + "/" + p[1]; return; }
    var on = t.textContent.trim() !== "★", r = await papi("bookmark", { m: "POST", b: { id: +t.dataset.psbm, on: on } }); if (r.ok) { t.textContent = on ? "★" : "☆"; toast(on ? "Tersimpan ✓" : "Dihapus dari tersimpan"); }
  });

  async function comparePage(a, b, k) {
    var r = await papi("compare?a=" + a + "&b=" + b); if (!alive(k)) return; if (!r.ok) return setP("<div class='pn g empty'>" + esc((r.j && r.j.err) || "Gagal") + "</div>");
    var D = r.j.items, F = P0.meta.fields, order = ["causal", "lifecycle", "geo", "transmission", "clinical", "morphology", "diagnosis", "treatment", "prevention"];
    var row = function (l, f) { return "<tr><td>" + esc(l) + "</td>" + D.map(function (d) { return "<td>" + f(d) + "</td>"; }).join("") + "</tr>"; };
    var rows = row("Kelompok", function (d) { return esc(P0.meta.groups[d.grp] || "—"); });
    order.forEach(function (f) { if (!D.some(function (d) { return d.facts.some(function (x) { return x.field === f; }); })) return; rows += row(F[f], function (d) { var v = d.facts.filter(function (x) { return x.field === f; }); return v.length ? v.map(function (x) { return srcTag(x.src) + "<br>" + esc(x.value.replace(/\*\*/g, "")); }).join("<br><br>") : NA; }); });
    setP("<h2 style='font-size:18px'>⇄ Perbandingan Parasit</h2><div class='fm-sec g'><div class='fm-tw'><table class='fm-tb fm-cmp'><tr><th></th>" + D.map(function (d) { return "<th><a style='color:var(--gold)' href='#/parasito/lihat/" + d.id + "'>" + esc(d.name) + "</a></th>"; }).join("") + "</tr>" + rows + "</table></div></div>" + DISC + "<div class='fm-row'><a class='btn s' href='#/parasito'>‹ Beranda</a></div>");
  }
  async function savedPage(k) {
    var r = await papi("bookmarks"); if (!alive(k)) return; var rows = (r.ok && r.j.rows) || [];
    setP("<h2 style='font-size:18px'>★ Tersimpan</h2>" + (rows.length ? rows.map(function (d) { return "<a class='fm-card g' href='#/parasito/lihat/" + d.id + "'><b>" + (ICON[d.grp] || "🔬") + " " + esc(d.name) + "</b></a>"; }).join("") : "<div class='pn g empty'>Belum ada yang tersimpan. Tekan ☆ pada halaman parasit.</div>") + "<div class='fm-row'><a class='btn s' href='#/parasito'>‹ Beranda</a></div>");
  }
})();
