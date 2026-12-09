/* ASTERION — PARASITOLOGI (halaman mahasiswa). Memakai $, esc, api, S, toast, skel milik index.html
   dan kelas CSS .fm-* (disuntikkan di bawah). Semua isi berasal dari /api/parasito (CDC DPDx, CDC Parasites, NCBI Taxonomy). Tanpa kuis. */
(function () {
  "use strict";
  var PS_CSS = ".fm-hero{border-radius:24px;padding:20px 18px;margin:6px 0 14px;text-align:center;background:linear-gradient(135deg,rgba(177,140,255,.22),rgba(245,192,74,.12));border:1px solid rgba(245,192,74,.35)}.fm-hero h1{font-size:clamp(24px,7vw,36px);margin:0 0 4px}.fm-hero p{margin:6px 0 4px;color:var(--mut);font-size:13px;line-height:1.5}" +
    ".fm-row{display:flex;flex-wrap:wrap;gap:8px}.fm-row>*{flex:1;min-width:130px}.fm-row>a.btn,.fm-row>button.btn{display:flex;align-items:center;justify-content:center;text-align:center;text-decoration:none;margin-top:0}a.btn{display:inline-block;text-decoration:none;text-align:center}" +
    ".fm-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:10px 0}.fm-st{border-radius:16px;padding:12px 8px;text-align:center}.fm-st b{display:block;font-size:22px}.fm-st small{color:var(--mut);font-size:11px}" +
    ".fm-chips{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.fm-chips .chip.on{font-weight:700}" +
    ".fm-sgw{position:relative}.fm-sg{position:absolute;left:0;right:0;top:100%;z-index:60;margin-top:4px;border-radius:14px;max-height:min(60vh,380px);overflow:auto;background:var(--bg1);border:1px solid var(--line);box-shadow:0 14px 34px rgba(8,4,24,.45)}:root[data-theme=light] .fm-sg{background:#fff}" +
    ".fm-it{display:flex;gap:10px;align-items:center;padding:10px 12px;cursor:pointer;border-bottom:1px solid var(--line);text-decoration:none;color:inherit}.fm-it:last-child{border-bottom:0}.fm-it.on,.fm-it:hover{background:rgba(245,192,74,.16)}.fm-it .ic{flex:none;font-size:18px}.fm-it .tx{flex:1;min-width:0}.fm-it b{display:block;font-size:14px;overflow-wrap:anywhere}.fm-it small{display:block;color:var(--mut);font-size:11px;margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fm-it mark{background:rgba(245,192,74,.4);color:inherit;border-radius:3px;padding:0 1px}.fm-sg .fm-msg{padding:12px;color:var(--mut);font-size:13px}" +
    ".fm-card{padding:14px;border-radius:18px;margin-bottom:10px;display:block;color:inherit;text-decoration:none}.fm-card b{font-size:15px}.fm-card small{display:block;color:var(--mut);font-size:12px;margin-top:3px;line-height:1.45}.fm-card .fm-top{display:flex;gap:8px;align-items:flex-start}.fm-card .fm-top>div{flex:1;min-width:0}" +
    ".fm-na{color:var(--mut);font-style:italic;font-size:13px}.fm-disc{font-size:12px;line-height:1.5;color:var(--mut);padding:10px 12px;border-radius:12px;border:1px dashed var(--line);margin:10px 0}.fm-warn{padding:10px 12px;border-radius:12px;border:1px solid rgba(251,191,36,.5);background:rgba(251,191,36,.12);font-size:13px;line-height:1.5;margin:10px 0}" +
    ".fm-sec{border-radius:18px;padding:14px;margin:10px 0}.fm-sec>h3{margin:0 0 8px;font:700 12px Cinzel,serif;letter-spacing:.14em;color:var(--gold);text-transform:uppercase}.fm-kv{display:grid;grid-template-columns:minmax(110px,32%) 1fr;gap:6px 12px;font-size:13px;line-height:1.5}.fm-kv>b{color:var(--mut);font-weight:600}.fm-kv>div{overflow-wrap:anywhere}@media(max-width:520px){.fm-kv{grid-template-columns:1fr}.fm-kv>b{margin-top:6px}}" +
    ".fm-fact{padding:8px 0;border-bottom:1px dashed var(--line);font-size:13px;line-height:1.55}.fm-fact:last-child{border-bottom:0}.fm-fact .fm-fh{font-weight:700;font-size:12px;color:var(--gold);margin-bottom:3px}.fm-fact .fm-v{white-space:pre-line;overflow-wrap:anywhere}.fm-fact .fm-v.fm-md{white-space:normal}.fm-fact .fm-md .fm-h:first-child{margin-top:2px}.fm-trb.blk{display:block;margin:0 0 6px}.fm-src{font-size:10px!important;margin:2px 4px 2px 0;display:inline-block}" +
    ".fm-md p{margin:0 0 10px;line-height:1.7;font-size:14px;overflow-wrap:anywhere}.fm-md p:last-child{margin-bottom:0}.fm-md p>b:first-child{color:var(--gold)}.fm-md .fm-h{margin:18px 0 8px;padding-bottom:5px;border-bottom:1px solid var(--line);font-size:13px;font-weight:700;color:var(--gold);letter-spacing:.03em}.fm-md>.fm-h:first-child,.fm-md>.fm-more+.fm-h{margin-top:4px}.fm-md .fm-h2{margin:14px 0 6px;font-size:12.5px;font-weight:700;color:var(--mut);letter-spacing:.02em}.fm-md .fm-cap{margin:12px 0 6px;font-size:12px;font-weight:600;color:var(--gold);line-height:1.45}.fm-md .fm-cap+div{margin-top:0}.fm-tb th[scope=row]{font-weight:600;color:inherit;white-space:normal;min-width:104px}.fm-tb .fm-n{color:var(--mut);font-weight:400;font-size:11px}.fm-md ul{margin:2px 0 12px;padding-left:20px;line-height:1.65;font-size:14px}.fm-md li{margin:0 0 5px;padding-left:2px;overflow-wrap:anywhere}.fm-md li::marker{color:var(--gold)}.fm-ref{color:var(--mut);font-size:11.5px;white-space:nowrap}.fm-num td{font-variant-numeric:tabular-nums}.fm-num td{white-space:nowrap}.fm-num th{white-space:normal;line-height:1.35}.fm-md li.fm-eq{list-style:none;margin-left:-14px}.fm-frac{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;margin:2px 6px}.fm-frac>span{padding:2px 8px}.fm-frac>span:first-child{border-bottom:1.5px solid var(--gold)}.fm-more{margin-top:8px}.fm-more>summary{cursor:pointer;color:var(--gold);font-size:12.5px;font-weight:600;padding:6px 0;list-style:none}.fm-more>summary::-webkit-details-marker{display:none}.fm-more>summary::before{content:'▸ '}.fm-more[open]>summary::before{content:'▾ '}.fm-more[open]>summary{margin-bottom:4px}.fm-tw{overflow-x:auto;margin:0 0 10px}.fm-tb{border-collapse:collapse;width:100%;font-size:13px}.fm-tb th,.fm-tb td{padding:7px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}.fm-tb th{color:var(--gold);font-weight:600;white-space:nowrap}" +
    ".fm-sev{display:inline-block;font:700 11px Inter,sans-serif;padding:3px 10px;border-radius:999px;border:1px solid var(--line)}.fm-sev.bad{background:rgba(248,113,113,.22);color:var(--bad);border-color:var(--bad)}.fm-sev.warn{background:rgba(251,191,36,.2);color:var(--warn);border-color:var(--warn)}.fm-sev.ok{background:rgba(74,222,128,.18);color:var(--ok);border-color:var(--ok)}.fm-sev.neu{background:rgba(128,128,160,.2)}" +
    ".fm-pair{border-radius:18px;padding:14px;margin-bottom:12px;border-left:5px solid var(--line)}.fm-pair.bad{border-left-color:var(--bad)}.fm-pair.warn{border-left-color:var(--warn)}.fm-pair.ok{border-left-color:var(--ok)}.fm-pair h4{margin:0 0 6px;font-size:15px}.fm-ib{padding:10px 0;border-top:1px dashed var(--line)}.fm-pick{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.fm-pk{display:inline-flex;align-items:center;gap:6px;padding:6px 6px 6px 12px;border-radius:999px;font-size:13px;font-weight:600}.fm-pk button{border:0;background:rgba(128,128,160,.3);color:inherit;border-radius:50%;width:22px;height:22px;cursor:pointer}" +
    ".fm-bar{position:sticky;bottom:78px;z-index:20;border-radius:16px;padding:10px 12px;margin-top:10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:var(--bg1);border:1px solid var(--gold)}:root[data-theme=light] .fm-bar{background:#fff}.fm-bar .t{flex:1;font-size:12px;min-width:140px}.fm-bar .btn{margin-top:0}" +
    ".fm-prog{height:8px;border-radius:99px;background:rgba(128,128,160,.25);overflow:hidden;margin:8px 0}.fm-prog i{display:block;height:100%;background:linear-gradient(90deg,#b18cff,#f5c04a);transition:width .25s}" +
    ".fm-crumb{font-size:12px;color:var(--mut);margin:4px 2px 8px}.fm-crumb a{color:var(--gold);text-decoration:none}.fm-x{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.fm-x .sp{flex:1}" +
    ".fm-big{text-align:center;padding:22px 10px}.fm-big .sc{font:900 54px Cinzel,serif;color:var(--gold)}" +
    ".fm-cmp th:first-child,.fm-cmp td:first-child{color:var(--gold);font-weight:600;width:28%}.fm-cmp td{font-size:12.5px;line-height:1.5;white-space:pre-line}.fm-star{cursor:pointer;border:0;background:none;font-size:20px;color:var(--gold);padding:2px 6px}.fm-mc{display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:16px;margin-bottom:8px;color:inherit;text-decoration:none}.fm-mc .ck{flex:none;width:22px;height:22px;border-radius:50%;border:2px solid var(--line);display:flex;align-items:center;justify-content:center;font-size:12px}.fm-mc.done .ck{background:var(--ok);border-color:var(--ok);color:#06240f}.fm-mc.dis{opacity:.5;pointer-events:none}" +
    ".fm-tbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 12px;border-radius:14px;margin:8px 0 4px}.fm-trb{display:inline-block;font:600 10px Inter,sans-serif;color:var(--mut);margin-left:6px;vertical-align:middle}" +
    ".fm-sel{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:16px;margin-bottom:8px;cursor:pointer}.fm-sel input{width:auto;margin-top:3px}.fm-sel.on{box-shadow:0 0 0 2px var(--gold)}";
  (function () { var s = document.createElement("style"); s.id = "ps-css"; s.textContent = PS_CSS; document.head.appendChild(s); })();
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
