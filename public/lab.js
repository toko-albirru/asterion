/* ASTERION — LAB: menampilkan demo resmi Google (Hugging Face Space) untuk EmbeddingGemma for Biomedicine. */
(function () {
  "use strict";
  var D = {
    cxr: ["CXR Classification", "Klasifikasi rontgen dada dengan teks atau classifier kecil", "cxr-classification"],
    kasus: ["Similar Case Search", "Cari kasus mirip: rontgen, mammografi, foto kulit", "similar-case-search"],
    pedoman: ["Clinical Guideline Search", "Cari bagian pedoman klinis yang relevan", "clinical-guideline-search"],
    patologi: ["Digital Pathology", "Jaringan outlier dan classifier petak pada slide histopatologi", "path-demo"]
  };
  var LOKAL = { cxr: "/demo/cxr/", kasus: "/demo/kasus/", pedoman: "/demo/pedoman/" };
  window.pLab = function (P) {
    var k = P && D.hasOwnProperty(P[1]) ? P[1] : "";
    var note = "<p style='font-size:12px;color:var(--mut)'>Demo milik Google, dijalankan di Hugging Face, hanya untuk ilustrasi dan bukan alat diagnosis. Jangan masukkan data pasien.</p>";
    if (!k) return "<div id='lab'><h2>Lab Biomedis</h2>" + Object.keys(D).map(function (x) { return "<a href='" + (LOKAL[x] || "#/lab/" + x) + "' style='display:block;padding:12px 0;border-top:1px solid var(--line);color:inherit;text-decoration:none'><b>" + D[x][0] + "</b><br><span style='font-size:13px;color:var(--mut)'>" + D[x][1] + "</span></a>"; }).join("") + note + "</div>";
    var id = "embeddinggemma-biomed-" + D[k][2];
    if (LOKAL[k]) { setTimeout(function () { location.href = LOKAL[k]; }, 0); return "<div id='lab'><p>Membuka demo...</p><a href='" + LOKAL[k] + "'>Buka</a></div>"; }
    return "<div id='lab'><p><a href='#/lab' style='color:var(--gold)'>Kembali ke Lab</a> · <a href='https://huggingface.co/spaces/google/" + id + "' target='_blank' rel='noopener' style='color:var(--gold)'>Buka di tab baru</a></p>" +
      "<iframe src='https://google-" + id + ".hf.space' title='" + D[k][0] + "' style='width:100%;height:80vh;border:1px solid var(--line);border-radius:12px;background:#fff' allow='clipboard-write; fullscreen'></iframe>" + note + "</div>";
  };
})();
