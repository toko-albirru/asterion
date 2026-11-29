// Preload uji: mengganti fetch ke cdc.gov & NCBI dengan fixture berbentuk dokumen (scripts/fixtures/parasito).
// Hanya memeriksa logika kode — BUKAN bukti layanan asli bekerja.
import fs from "node:fs";
const real = globalThis.fetch, fx = (n) => fs.readFileSync(new URL("./fixtures/parasito/" + n, import.meta.url), "utf8");
const R = (b, ct, s = 200) => new Response(b, { status: s, headers: { "content-type": ct } });
globalThis.fetch = async (url, o) => {
  const u = String(url);
  if (u.startsWith("https://www.cdc.gov/")) {
    if (u.endsWith("/dpdx/az.html")) return R(fx("az.html"), "text/html");
    if (u.endsWith("/dpdx/giardiasis/index.html")) return R(fx("dpdx-giardiasis.html"), "text/html");
    if (u.endsWith("/giardia/about/index.html")) return R(fx("cdc-giardia-about.html"), "text/html");
    if (u.endsWith("/giardia/hcp/clinical-care/index.html")) return R(fx("cdc-giardia-hcp.html"), "text/html");
    return R("nf", "text/html", 404);
  }
  if (u.includes("eutils.ncbi.nlm.nih.gov")) {
    if (u.includes("esearch")) return decodeURIComponent(u).includes("Giardia duodenalis") ? R(fx("ncbi-esearch.json"), "application/json") : R('{"esearchresult":{"idlist":[]}}', "application/json");
    if (u.includes("efetch")) return R(fx("ncbi-efetch.xml"), "application/xml");
  }
  return real(url, o);
};
