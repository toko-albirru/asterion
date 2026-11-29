// Uji API Parasitologi end-to-end (server lokal + fixture). Jalankan:
//   DATA_DIR=/tmp/pt/data PORT=3112 ADMIN_PASSWORD=adm123 node --import ./scripts/mock-fetch-parasito.mjs server.js &
//   BASE=http://127.0.0.1:3112 ADMIN_PW=adm123 node scripts/test-parasito.mjs
const BASE = process.env.BASE || "http://127.0.0.1:3112", ADMIN_PW = process.env.ADMIN_PW || "adm123";
if (!/^(https?:\/\/)(127\.0\.0\.1|localhost)/.test(BASE)) { console.error("Menolak: hanya server lokal."); process.exit(2); }
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };
const call = async (tok, p, o = {}) => { const r = await fetch(BASE + "/api/" + p, { method: o.m || "GET", headers: { "content-type": "application/json", authorization: "Bearer " + tok }, body: o.b ? JSON.stringify(o.b) : undefined }); let j = null; try { j = await r.json(); } catch {} return { s: r.status, j }; };
const login = async (u, p) => (await (await fetch(BASE + "/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ u, p }) })).json());
const A = (await login("admin", ADMIN_PW)).token; let S = (await login("G0025001", "G0025001")).token; await call(S, "changepw", { m: "POST", b: { np: "rahasia123" } }); S = (await login("G0025001", "rahasia123")).token;
const adm = (p, b, m = "POST") => call(A, "parasito/admin/" + p, { m, b }), stu = (p, o) => call(S, "parasito/" + p, o);

ok((await fetch(BASE + "/api/parasito/home")).status === 401, "tanpa token → 401");
ok((await stu("admin/stats")).s === 403 && (await call(S, "parasito/admin/entry", { m: "POST", b: { name: "x" } })).s === 403, "mahasiswa ke admin → 403");
let h = (await stu("home")).j; ok(h.total === 0, "awal: 0 data (tidak ada data tiruan)");

// impor A–Z
let ix = await adm("index/fetch", {}); ok(ix.s === 200 && ix.j.pages.length === 4, "index/fetch: 4 halaman");
let sv = await adm("index/save", { pages: ix.j.pages, last: true, tot_in: 0, tot_up: 0 }); ok(sv.j.nin === 4 && sv.j.nup === 0, "index/save: 4 baru");
sv = await adm("index/save", { pages: ix.j.pages }); ok(sv.j.nin === 0 && sv.j.nup === 4, "impor ulang tidak menggandakan");
ok((await adm("index/save", { pages: [{ slug: "../x", name: "x", url: "https://evil.com/dpdx/x/index.html" }] })).s === 400, "entri tak valid / host asing ditolak");
let el = (await adm("entries?q=giardia", null, "GET")).j; ok(el.total === 1 && el.rows[0].status === "draft", "draft ditemukan lewat nama ilmiah");
const gid = el.rows[0].id;
ok((await stu("entry/" + gid)).s === 404 && (await stu("list")).j.total === 0, "draft tidak terlihat mahasiswa");

// sinkron
let pl = (await adm("sync-plan", { srcs: ["cdc_dpdx", "cdc_web", "cdc_hcp", "ncbi"] })).j.items; ok(pl.length === 4 * 4 - 0 - 0 || pl.length > 8, "rencana sinkron: " + pl.length);
const run = async (id, src) => (await adm("sync-all", { items: [[id, src]] })).j.out[0];
let r1 = await run(gid, "cdc_dpdx"); ok(r1.ok === 1 && /causal/.test(r1.r) && /tautan terapi/.test(r1.r), "DPDx: " + r1.r);
let r2 = await run(gid, "cdc_web"); ok(r2.ok === 1 && /tautan klinis/.test(r2.r), "CDC web: " + r2.r);
let r3 = await run(gid, "cdc_hcp"); ok(r3.ok === 1 && /treatment/.test(r3.r), "CDC hcp: " + r3.r);
let r4 = await run(gid, "ncbi"); ok(r4.ok === 1 && /5741/.test(r4.r) && /Protozoa/.test(r4.r), "NCBI: " + r4.r);
const ame = (await adm("entries?q=amebiasis", null, "GET")).j.rows[0]; let r5 = await run(ame.id, "cdc_dpdx"); ok(r5.ok === 2, "halaman 404 → 'tidak ditemukan', bukan galat: " + r5.r);
let r6 = await run(ame.id, "cdc_web"); ok(r6.ok === 2 && /belum ada tautan/.test(r6.r), "tanpa tautan CDC → ok=2");
let r7 = await run(ame.id, "ncbi"); ok(r7.ok === 2 && /tidak ditemukan/.test(r7.r), "NCBI tak ketemu → ok=2");
ok((await adm("sync-all", { items: [[gid, "bukan-sumber"]] })).j.done === 0, "sumber tak dikenal diabaikan");
pl = (await adm("sync-plan", { srcs: ["cdc_dpdx"] })).j.items; ok(!pl.some((x) => x[0] === gid), "sinkron ulang: yang baru disinkron dilewati");
ok((await adm("sync-plan", { srcs: ["cdc_dpdx"], force: true })).j.items.some((x) => x[0] === gid), "force: ikut lagi");
ok((await adm("test-source", { src: "cdc_dpdx" })).j.ok === true && (await adm("test-source", { src: "ncbi" })).j.ok === true, "uji koneksi (fixture)");

// publikasi
let ad = (await adm("entry/" + gid, null, "GET")).j; ok(ad.entry.grp === "protozoa" && ad.entry.taxon_id === "5741" && ad.entry.summary.startsWith("Giardia duodenalis is"), "kelompok, TaxID, ringkasan terisi dari sumber");
ok(ad.facts.some((f) => f.src === "cdc_dpdx" && f.field === "morphology") && ad.facts.some((f) => f.src === "ncbi" && f.field === "taxonomy"), "fakta per sumber tersimpan");
await adm("status", { ids: [gid], to: "published" });
let en = (await stu("entry/" + gid)).j; ok(en.entry.name === "Giardiasis" && en.facts[0].field && en.names.some((n) => n.kind === "organism"), "mahasiswa melihat data terbit");
const order = Object.keys((await stu("meta")).j.fields); ok(en.facts.every((f, i, a) => !i || order.indexOf(a[i - 1].field) <= order.indexOf(f.field)), "urutan bidang mengikuti daftar");
ok(en.facts.every((f) => f.sid.startsWith("https://")) && en.entry.dpdx_url.includes("dpdx"), "setiap isi membawa sumber & URL");
ok((await stu("suggest?q=lamblia")).j.items.length === 1 || (await stu("suggest?q=giardia")).j.items[0].id === gid, "saran pencarian");
ok((await stu("suggest?q=amebiasis")).j.items.length === 0, "saran tidak menampilkan draft");
let ls = (await stu("list?grp=protozoa")).j; ok(ls.total === 1 && ls.rows[0].organisms.length >= 1, "daftar per kelompok");
ok((await stu("home")).j.recent.length === 1, "terakhir dibuka tercatat");
ok((await stu("bookmark", { m: "POST", b: { id: gid, on: true } })).j.on === true && (await stu("bookmarks")).j.rows.length === 1, "bookmark");

// pembaruan sinkron pada data terbit → menunggu persetujuan
await adm("entry", { id: gid, name: "Giardiasis", grp: "protozoa", facts: {} });
const cur = (await adm("entry/" + gid, null, "GET")).j.facts.find((f) => f.src === "cdc_dpdx" && f.field === "geo");
ok(cur && cur.pending == null, "tidak ada pending bila isi sama");

// entri manual + hapus
let mn = await adm("entry", { name: "ZZ-UJI Parasit", grp: "nematoda", organisms: "Zzus testus; Zzus alter", facts: { clinical: "Gejala uji.", treatment: "Terapi uji." } }); ok(mn.s === 200, "entri manual");
await adm("status", { all: true, to: "published" }); ok((await stu("list")).j.total === 5, "publikasi semua aktif");
ok((await stu("compare?a=" + gid + "&b=" + mn.j.id)).j.items.length === 2, "banding dua entri");
ok((await adm("entry/del", { ids: [mn.j.id] })).j.n === 1 && (await stu("entry/" + mn.j.id)).s === 404, "hapus permanen");
ok((await stu("tidak-ada")).s === 404, "rute tak dikenal → 404");
ok((await adm("stats", null, "GET")).j.entries.n === 4, "statistik admin");
console.log(pass + " lulus, " + fail + " gagal"); process.exit(fail ? 1 : 0);
