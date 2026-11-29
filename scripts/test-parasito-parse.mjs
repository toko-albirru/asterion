// Uji parser Parasitologi dengan fixture berbentuk halaman CDC/NCBI. Memeriksa LOGIKA parser, bukan layanan asli.
import fs from "node:fs";
import { parseAZ, parseDpdx, parseCdcWeb, parseTaxXml, groupFromLineage, organismQuery, decode } from "../src/parasito.js";
const fx = (n) => fs.readFileSync(new URL("./fixtures/parasito/" + n, import.meta.url), "utf8");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };

const az = parseAZ(fx("az.html")); const by = Object.fromEntries(az.map((x) => [x.slug, x]));
ok(az.length === 4 && !by.diagnosticprocedures, "A–Z: 4 halaman unik, menu prosedur diagnostik diabaikan (" + az.map((x) => x.slug) + ")");
ok(by.giardiasis.aliases.length === 2 && by.giardiasis.aliases.filter((a) => a.org).length === 1, "A–Z: alias unik, italic = organisme");
ok(by.giardiasis.name === "Giardiasis" && by.ticks.name === "ticks (hard)", "A–Z: nama utama dipilih dari alias non-italik");
ok(by.amebiasis.url === "https://www.cdc.gov/dpdx/amebiasis/index.html", "A–Z: URL lengkap");

const d = parseDpdx(fx("dpdx-giardiasis.html"), "https://www.cdc.gov/dpdx/giardiasis/index.html");
ok(d.title === "Giardiasis", "DPDx: judul dari <title>");
ok(["causal", "lifecycle", "geo", "clinical", "morphology", "diagnosis", "treatment"].every((k) => d.facts[k]), "DPDx: semua bidang terbaca: " + Object.keys(d.facts));
ok(d.facts.causal.startsWith("Giardia duodenalis is a protozoan"), "DPDx: agen penyebab");
ok(/\(1\)/.test(d.facts.lifecycle) && /\(2\)/.test(d.facts.lifecycle) && !/lifecycle|\.gif/.test(d.facts.lifecycle), "DPDx: angka siklus hidup dipertahankan, gambar dibuang");
ok(!/Figure [A-Z]/.test(d.facts.clinical + d.facts.morphology), "DPDx: keterangan 'Figure' tidak ikut");
ok(!/cysts in wet mounts/.test(d.facts.clinical) && /oval to ellipsoid/.test(d.facts.morphology), "DPDx: deskripsi galeri masuk Morfologi, bukan Gambaran Klinis");
ok((d.facts.morphology.match(/oval to ellipsoid/g) || []).length === 1, "DPDx: deskripsi berulang di galeri hanya sekali");
ok(/8-19 µm/.test(d.facts.morphology), "DPDx: entitas &micro; didekode");
ok(/\*\*Direct Immunofluorescence Assay/.test(d.facts.diagnosis), "DPDx: subjudul menjadi tebal di dalam bidang diagnosis");
ok(!/educational resource|Last Reviewed|Facebook|Policies/.test(Object.values(d.facts).join(" ")), "DPDx: footer/menu tidak ikut");
ok(d.treatUrl === "https://www.cdc.gov/giardia/about/index.html", "DPDx: tautan terapi → halaman CDC (" + d.treatUrl + ")");
ok(d.reviewed === "June 5, 2024", "DPDx: tanggal tinjauan CDC");

const w = parseCdcWeb(fx("cdc-giardia-about.html"), "https://www.cdc.gov/giardia/about/index.html");
ok(["keypoints", "overview", "clinical", "risk", "transmission", "prevention", "treatment", "notes"].every((k) => w.facts[k]), "CDC web: bidang terbaca: " + Object.keys(w.facts));
ok(/^- Giardia is a tiny parasite/.test(w.facts.keypoints) && /^- Diarrhea/m.test(w.facts.clinical), "CDC web: daftar berpoin");
ok(/\*\*Giardia in the United States\*\*/.test(w.facts.overview), "CDC web: sub-bagian h3 ikut ke Ringkasan");
ok(/\*\*Animal transmission\*\*/.test(w.facts.notes) && !/menu junk|Estimating/.test(Object.values(w.facts).join(" ")), "CDC web: bagian tak dikenal → Catatan; menu & 'On This Page' berhenti");
ok(w.hcpUrl === "https://www.cdc.gov/giardia/hcp/clinical-care/index.html", "CDC web: tautan klinis (hcp) ditemukan");
const h = parseCdcWeb(fx("cdc-giardia-hcp.html"), "https://www.cdc.gov/giardia/hcp/clinical-care/index.html");
ok(/Tinidazole/.test(h.facts.treatment) && h.facts.overview, "CDC hcp: terapi terbaca");

const tx = parseTaxXml(fx("ncbi-efetch.xml"));
ok(tx.id === "5741" && tx.rank === "species" && tx.name === "Giardia intestinalis" && tx.names.length === 3, "NCBI: XML taksonomi");
ok(groupFromLineage(tx.lineage) === "protozoa", "NCBI: lineage Metamonada → Protozoa");
ok(groupFromLineage("cellular organisms; Eukaryota; Metazoa; Nematoda; Chromadorea") === "nematoda" && groupFromLineage("x; Platyhelminthes; Cestoda; y") === "cestoda" && groupFromLineage("a; Fungi; b") === "fungi" && groupFromLineage("Bacteria") === "", "NCBI: pemetaan kelompok");
ok(organismQuery("Giardia duodenalis (syn. G. lamblia)") === "Giardia duodenalis" && organismQuery("Free-living amebic infections") === "", "nama ilmiah untuk pencarian");
ok(decode("&amp;&#181;&#x3b2;&nbsp;x") === "&µβ x", "decode entitas");
console.log(pass + " lulus, " + fail + " gagal"); process.exit(fail ? 1 : 0);
