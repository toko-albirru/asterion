/* ASTERION — PARASITOLOGI (panel admin). Dimuat sesuai kebutuhan oleh parasito.js. */
(function () {
  "use strict";
  var g = function (i) { return document.getElementById(i); }, v = function (i) { var e = g(i); return e ? e.value : ""; };
  var papi = function (p, o) { return api("parasito/" + p, o); };
  var fdate = function (t) { return t ? new Date(t).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"; };
  var H = null, A = { pg: 0, q: "", st: "", grp: "", run: 0, stop: false };
  var NAV = [["", "📊 Ringkasan"], ["data", "🔬 Data"], ["sinkron", "⬇️ Impor & Sinkron"], ["riwayat", "🕘 Riwayat"]];
  var wrap = function (title, body) { return "<div class='fm-chips' style='margin-top:0'>" + NAV.map(function (x) { return "<a class='chip g' href='#/parasito/admin" + (x[0] ? "/" + x[0] : "") + "'>" + x[1] + "</a>"; }).join("") + "</div><h2 style='font-size:18px'>" + title + "</h2>" + body + "<div class='fm-row' style='margin-top:12px'><a class='btn s' href='#/parasito'>‹ Halaman mahasiswa</a></div>"; };
  var fail = function (r) { toast((r && r.j && r.j.err) || "Gagal"); };
  var sel = function (id, map, cur, all) { return "<select id='" + id + "' class='in'>" + (all ? "<option value=''>" + all + "</option>" : "") + Object.keys(map).map(function (k) { return "<option value='" + k + "'" + (k === cur ? " selected" : "") + ">" + esc(map[k]) + "</option>"; }).join("") + "</select>"; };
  var fld = function (id, label, val, area) { return "<label for='" + id + "'>" + label + "</label>" + (area ? "<textarea id='" + id + "' class='in' rows='5'>" + esc(val || "") + "</textarea>" : "<input id='" + id + "' class='in' value='" + esc(val || "") + "'>"); };

  window.PSAdmin = async function (P, k, h) {
    H = h; var s = P[2] || ""; await PS.meta();
    if (s === "") return summary(k);
    if (s === "data") return P[3] ? edit(P[3], k) : dataList(k);
    if (s === "sinkron") return syncPage(k);
    if (s === "riwayat") return logPage(k);
    location.hash = "#/parasito/admin";
  };

  async function summary(k) {
    var r = await papi("admin/stats"); if (!H.alive(k)) return; if (!r.ok) return H.set(wrap("Ringkasan", "<div class='pn g empty'>" + esc((r.j && r.j.err) || "Gagal") + "</div>"));
    var d = r.j, e = d.entries, o = d.other, st = function (n, l) { return "<div class='fm-st g'><b>" + (n || 0) + "</b><small>" + l + "</small></div>"; };
    var u1 = d.d1, h = (u1 && u1.blocked ? "<div class='fm-warn'>⛔ Pemakaian database harian tinggi — sinkron dihentikan sementara.</div>" : "") + "<div class='fm-grid'>" + st(e.n, "data total") + st(e.pub, "dipublikasikan") + st(e.ver, "terverifikasi") + st(e.pen, "menunggu verifikasi") + st(e.dr, "draft") + st(o.facts, "bagian isi") + st(o.pend, "pembaruan tertunda") + st(o.nogrp, "belum berkelompok") + "</div>";
    h += "<div class='fm-row'><button class='btn' data-pa='pub-all'>🚀 Publikasikan semua data aktif</button></div><div class='hint'>Mahasiswa hanya melihat data berstatus Dipublikasikan. Periksa dulu isi di tab Data bila perlu.</div>";
    h += "<div class='sec'>SUMBER DATA</div>" + d.sources.map(function (s) {
      return "<div class='fm-sec g'><div class='fm-x'><b>" + esc(s.name) + "</b><span class='sp'></span>" + (s.url ? "<a class='tag' target='_blank' rel='noopener noreferrer' href='" + esc(s.url) + "'>buka ↗</a>" : "") + "</div><div class='hint'>" + esc(s.descr) + "</div><div class='hint'>Bagian isi: " + s.facts + (s.can_sync ? " · tersinkron " + s.synced + " (ok " + s.good + ", tidak ditemukan " + s.notfound + ", galat " + s.bad + ")" : "") + " · sinkron terakhir " + fdate(s.last_sync) + "</div>" +
        "<div class='fm-row'><label style='flex:none;display:flex;gap:6px;align-items:center'><input type='checkbox' data-psrc='" + s.code + "'" + (s.enabled ? " checked" : "") + " style='width:auto'> aktif</label>" + (s.can_sync ? "<button class='btn s' data-pa='test' data-src='" + s.code + "'>Uji koneksi</button>" : "") + "</div><div class='hint' id='ps-t-" + s.code + "'></div></div>";
    }).join("");
    H.set(wrap("Ringkasan", h));
  }

  async function dataList(k) {
    var r = await papi("admin/entries?pg=" + A.pg + "&q=" + encodeURIComponent(A.q) + "&st=" + A.st + "&grp=" + A.grp); if (!H.alive(k)) return; var d = r.j, pages = Math.ceil(d.total / d.ps);
    var h = "<div class='fm-row'><input id='aq' class='in' placeholder='Cari nama…' value='" + esc(A.q) + "'>" + sel("ast", PS.P0.meta.status, A.st, "Semua status") + sel("agp", Object.assign({ none: "Belum berkelompok" }, PS.P0.meta.groups), A.grp, "Semua kelompok") + "<button class='btn s' data-pa='filter'>Cari</button><a class='btn' href='#/parasito/admin/data/baru'>＋ Tambah</a></div>";
    h += "<div class='hint'>" + d.total + " data</div>" + d.rows.map(function (x) { return "<a class='fm-card g' href='#/parasito/admin/data/" + x.id + "'><div class='fm-top'><div><b>" + esc(x.name) + (x.active ? "" : " (nonaktif)") + "</b><small>" + esc((PS.P0.meta.groups[x.grp] || "tanpa kelompok") + " · " + x.src) + "</small></div><span class='tag " + (x.status === "published" ? "ok" : "warn") + "'>" + esc(PS.P0.meta.status[x.status]) + "</span></div></a>"; }).join("");
    if (pages > 1) h += "<div class='fm-row'><button class='btn s' data-pa='prev'" + (A.pg ? "" : " disabled") + ">‹</button><span class='hint'>" + (A.pg + 1) + " / " + pages + "</span><button class='btn s' data-pa='next'" + (A.pg + 1 < pages ? "" : " disabled") + ">›</button></div>";
    H.set(wrap("Data Parasit", h));
  }

  async function edit(id, k) {
    var isNew = id === "baru", d = { entry: { name: "", grp: "", summary: "", dpdx_url: "", cdc_url: "", hcp_url: "", status: "draft", active: 1 }, names: [], facts: [], state: [] };
    if (!isNew) { var r = await papi("admin/entry/" + id); if (!r.ok) return H.set(wrap("Data", "<div class='pn g empty'>Tidak ditemukan</div>")); d = r.j; }
    if (!H.alive(k)) return; A.eid = isNew ? 0 : +id; var e = d.entry, F = PS.P0.meta.fields, man = {}; d.facts.forEach(function (f) { if (f.src === "manual") man[f.field] = f.value; });
    var names = function (kind) { return d.names.filter(function (n) { return n.kind === kind && n.src === "manual"; }).map(function (n) { return n.name; }).join("; "); };
    var pend = d.facts.filter(function (f) { return f.pending != null; });
    var h = pend.length ? "<div class='fm-warn'>⏳ " + pend.length + " pembaruan dari sinkron menunggu persetujuan:</div>" + pend.map(function (f) { return "<div class='fm-sec g'><b>" + esc(F[f.field] || f.field) + "</b> · " + esc(f.src) + "<div class='fm-v' style='white-space:pre-wrap;max-height:160px;overflow:auto'>" + esc(f.pending) + "</div><div class='fm-row'><button class='btn' data-pa='fapp' data-f='" + esc(f.field) + "' data-src='" + esc(f.src) + "'>Setujui</button><button class='btn s' data-pa='frej' data-f='" + esc(f.field) + "' data-src='" + esc(f.src) + "'>Tolak</button></div></div>"; }).join("") : "";
    h += "<div class='pn g' style='margin-top:6px'>" + fld("eN", "Nama *", e.name) + "<label for='eG'>Kelompok</label>" + sel("eG", PS.P0.meta.groups, e.grp, "— belum dikelompokkan —") + fld("eS", "Ringkasan (maks. 600 karakter)", e.summary, true) + fld("eO", "Organisme (pisahkan dengan ;)", names("organism")) + fld("eY", "Sinonim / nama lain (pisahkan dengan ;)", names("synonym")) + fld("eU1", "URL DPDx (https://www.cdc.gov/…)", e.dpdx_url) + fld("eU2", "URL halaman CDC", e.cdc_url) + fld("eU3", "URL panduan klinis CDC", e.hcp_url) + "</div>";
    h += "<div class='sec'>ISI MANUAL (bersumber 'Entri Admin' — cantumkan rujukan di dalam teks)</div><div class='pn g' style='margin-top:6px'>" + Object.keys(F).filter(function (f) { return f !== "taxonomy"; }).map(function (f) { return fld("ef-" + f, esc(F[f]), man[f], true); }).join("") + "</div><div class='fm-row'><button class='btn' data-pa='save'>Simpan</button></div>";
    if (!isNew) {
      h += "<div class='sec'>STATUS & TINDAKAN</div><div class='fm-row'>" + PSstatusBtns(e) + "</div><div class='fm-row'><button class='btn s' data-pa='toggle'>" + (e.active ? "Nonaktifkan" : "Aktifkan") + "</button><button class='btn s' data-pa='del'>🗑️ Hapus</button></div>";
      h += "<div class='sec'>ISI DARI SUMBER (hanya baca)</div>" + d.facts.filter(function (f) { return f.src !== "manual"; }).map(function (f) { return "<div class='fm-sec g'><b>" + esc(F[f.field] || f.field) + "</b> " + PS.srcTag(f.src, f.sid) + "<div class='fm-v' style='white-space:pre-wrap;max-height:140px;overflow:auto'>" + esc(f.value) + "</div></div>"; }).join("") + (d.state.length ? "<div class='hint'>Status sinkron: " + d.state.map(function (s) { return esc(s.src + ": " + s.msg); }).join(" · ") + "</div>" : "");
    }
    H.set(wrap(isNew ? "Tambah Data" : "Edit: " + esc(e.name), h));
  }
  function PSstatusBtns(e) { return ["draft", "pending", "verified", "published"].map(function (s) { return "<button class='btn" + (e.status === s ? "" : " s") + "' data-pa='setst' data-to='" + s + "'>" + esc(PS.P0.meta.status[s]) + "</button>"; }).join(""); }

  /* ---------- impor & sinkron: dikerjakan bertahap oleh browser (aman untuk batas paket gratis) ---------- */
  async function syncPage(k) {
    var r = await papi("admin/stats"); if (!H.alive(k)) return; var src = r.ok ? r.j.sources.filter(function (s) { return s.can_sync; }) : [];
    var h = "<div class='fm-sec g'><b>1. Impor daftar parasit dari DPDx A–Z (CDC)</b><div class='hint'>Membuat data berstatus Draft beserta nama-nama pencarian (nama penyakit & nama ilmiah). Aman diulang; data yang sudah ada tidak ditimpa.</div><div class='fm-row'><button class='btn' data-pa='idx'>⬇️ Impor daftar A–Z</button></div></div>";
    h += "<div class='fm-sec g'><b>2. Ambil isi dari sumber</b><div class='hint'>Urutan otomatis: DPDx → CDC (masyarakat) → CDC (klinis) → NCBI Taxonomy. Isi yang sudah terbit tidak ditimpa; perubahan menunggu persetujuan Anda di tab Data.</div>" +
      src.map(function (s) { return "<label style='display:flex;gap:8px;align-items:center;margin:4px 0'><input type='checkbox' data-ss='" + s.code + "' checked style='width:auto'> " + esc(s.name) + (s.enabled ? "" : " <span class='tag warn'>nonaktif</span>") + "</label>"; }).join("") +
      "<label style='display:flex;gap:8px;align-items:center;margin:6px 0'><input type='checkbox' id='ssForce' style='width:auto'> ulangi semua (abaikan yang baru disinkron)</label><div class='fm-row'><button class='btn' data-pa='syncgo'>▶ Mulai sinkron</button><button class='btn s' data-pa='syncstop'>■ Hentikan</button></div></div>";
    h += "<div class='fm-sec g'><b>Kemajuan</b><div class='fm-prog'><i id='psBar' style='width:0'></i></div><div id='psLog' class='hint' style='white-space:pre-wrap;max-height:260px;overflow:auto'>Belum berjalan.</div></div>";
    H.set(wrap("Impor & Sinkron", h));
  }
  var say = function (t) { var e = g("psLog"); if (e) { e.textContent = t + "\n" + e.textContent.slice(0, 4000); } };
  async function importIndex() {
    A.stop = false; var r = await papi("admin/index/fetch", { m: "POST", b: {} }); if (!r.ok) return fail(r);
    var pages = r.j.pages, tin = 0, tup = 0; say("Terbaca " + pages.length + " halaman dari DPDx A–Z. Menyimpan…");
    for (var i = 0; i < pages.length; i += 10) {
      var part = pages.slice(i, i + 10), last = i + 10 >= pages.length, w = await papi("admin/index/save", { m: "POST", b: { pages: part, last: last, tot_in: tin, tot_up: tup } });
      if (!w.ok) { say("✗ " + ((w.j && w.j.err) || "gagal")); return; } tin += w.j.nin; tup += w.j.nup; var bar = g("psBar"); if (bar) bar.style.width = Math.round(Math.min(i + 10, pages.length) * 100 / pages.length) + "%";
    }
    say("✓ Selesai: " + tin + " data baru, " + tup + " sudah ada.");
  }
  async function runSync() {
    var srcs = [].map.call(document.querySelectorAll("[data-ss]:checked"), function (x) { return x.dataset.ss; }); if (!srcs.length) return toast("Pilih sumber");
    if (A.run) return; A.run = 1; A.stop = false;
    var pl = await papi("admin/sync-plan", { m: "POST", b: { srcs: srcs, force: !!(g("ssForce") && g("ssForce").checked) } }); if (!pl.ok) { A.run = 0; return fail(pl); }
    var items = pl.j.items, tot = { ok: 0, nf: 0, fail: 0 }; say("Rencana: " + items.length + " pekerjaan.");
    for (var i = 0; i < items.length && !A.stop; i += 2) {
      var last = i + 2 >= items.length, r = await papi("admin/sync-all", { m: "POST", b: { items: items.slice(i, i + 2), last: last, srcs: srcs, tot: tot } });
      if (!r.ok) { say("✗ " + ((r.j && r.j.err) || "gagal") + " — dihentikan."); break; }
      tot.ok += r.j.ok; tot.nf += r.j.notfound; tot.fail += r.j.fail; r.j.out.forEach(function (o) { say((o.ok === 1 ? "✓ " : o.ok === 2 ? "– " : "✗ ") + o.name + " [" + o.src + "] " + o.r); });
      var bar = g("psBar"); if (bar) bar.style.width = Math.round(Math.min(i + 2, items.length) * 100 / items.length) + "%";
    }
    say((A.stop ? "■ Dihentikan. " : "Selesai. ") + "ok " + tot.ok + ", tidak ditemukan " + tot.nf + ", galat " + tot.fail + "."); A.run = 0;
  }

  async function logPage(k) {
    var r = await papi("admin/log"); if (!H.alive(k)) return; var d = r.j;
    H.set(wrap("Riwayat", "<div class='sec'>SINKRON</div>" + (d.sync.map(function (x) { return "<div class='fm-sec g hint'>" + fdate(x.t) + " · " + esc(x.src) + " · " + esc(x.act) + " · baru " + x.n_in + ", ok " + x.n_up + ", lewat " + x.n_skip + "</div>"; }).join("") || "<div class='hint'>Kosong</div>") + "<div class='sec'>BELUM BERHASIL (tidak ditemukan / galat)</div>" + (d.state.map(function (x) { return "<div class='fm-sec g hint'>" + esc(x.name) + " · " + esc(x.src) + " · " + esc(x.msg) + "</div>"; }).join("") || "<div class='hint'>Tidak ada</div>") + "<div class='sec'>PERUBAHAN</div>" + (d.audit.map(function (x) { return "<div class='fm-sec g hint'>" + fdate(x.t) + " · " + esc(x.u) + " · " + esc(x.act) + " · " + esc(x.detail) + "</div>"; }).join("")))); 
  }

  document.addEventListener("change", async function (e) { var c = e.target; if (!c.dataset || !c.dataset.psrc || !g("ps")) return; var r = await papi("admin/sources", { m: "POST", b: { code: c.dataset.psrc, enabled: c.checked } }); toast(r.ok ? "Disimpan ✓" : "Gagal"); });
  document.addEventListener("click", async function (e) {
    var b = e.target.closest && e.target.closest("[data-pa]"); if (!b || !g("ps")) return; var a = b.dataset.pa, k = PS.P0.route;
    if (a === "filter") { A.q = v("aq").trim(); A.st = v("ast"); A.grp = v("agp"); A.pg = 0; dataList(k); }
    else if (a === "prev" || a === "next") { A.pg = Math.max(0, A.pg + (a === "next" ? 1 : -1)); dataList(k); }
    else if (a === "save") {
      var facts = {}; Object.keys(PS.P0.meta.fields).forEach(function (f) { if (g("ef-" + f)) facts[f] = v("ef-" + f); });
      var r = await papi("admin/entry", { m: "POST", b: { id: A.eid || undefined, name: v("eN"), grp: v("eG"), summary: v("eS"), organisms: v("eO"), synonyms: v("eY"), dpdx_url: v("eU1"), cdc_url: v("eU2"), hcp_url: v("eU3"), facts: facts } });
      if (r.ok) { toast("Tersimpan ✓"); location.hash = "#/parasito/admin/data/" + r.j.id; if (A.eid) edit(String(r.j.id), k); } else fail(r);
    }
    else if (a === "setst") { var r2 = await papi("admin/status", { m: "POST", b: { ids: [A.eid], to: b.dataset.to } }); if (r2.ok) { toast("Status diubah ✓"); edit(String(A.eid), k); } else fail(r2); }
    else if (a === "toggle") { var cur = b.textContent.trim() === "Nonaktifkan"; var r3 = await papi("admin/entry/active", { m: "POST", b: { id: A.eid, active: cur ? 0 : 1 } }); if (r3.ok) edit(String(A.eid), k); }
    else if (a === "del") { if (!(await Dlg.confirm("Hapus data ini beserta seluruh isinya? Tidak bisa dibatalkan.", { title: "Hapus data", icon: "🗑️", okText: "Hapus", danger: true }))) return; var r4 = await papi("admin/entry/del", { m: "POST", b: { ids: [A.eid] } }); if (r4.ok) location.hash = "#/parasito/admin/data"; else fail(r4); }
    else if (a === "fapp" || a === "frej") { var r5 = await papi("admin/fact/approve", { m: "POST", b: { entry_id: A.eid, field: b.dataset.f, src: b.dataset.src, reject: a === "frej" } }); if (r5.ok) edit(String(A.eid), k); else fail(r5); }
    else if (a === "pub-all") { if (!(await Dlg.confirm("Publikasikan SEMUA data aktif yang belum terbit? Mahasiswa akan langsung melihatnya.", { title: "Publikasi massal", icon: "🚀", okText: "Publikasikan" }))) return; var r6 = await papi("admin/status", { m: "POST", b: { all: true, to: "published" } }); toast(r6.ok ? r6.j.n + " data dipublikasikan ✓" : "Gagal"); if (r6.ok) summary(k); }
    else if (a === "test") { var el = g("ps-t-" + b.dataset.src); if (el) el.textContent = "Menguji…"; var r7 = await papi("admin/test-source", { m: "POST", b: { src: b.dataset.src } }); if (el) el.textContent = r7.ok ? (r7.j.ok ? "✓ " : "✗ ") + r7.j.msg + (r7.j.ms ? " (" + r7.j.ms + " ms)" : "") : "✗ " + ((r7.j && r7.j.err) || "gagal"); }
    else if (a === "idx") importIndex();
    else if (a === "syncgo") runSync();
    else if (a === "syncstop") { A.stop = true; }
  });
})();
