import fs from "node:fs"; import vm from "node:vm"; import assert from "node:assert";
const sb = { window: {} }; vm.createContext(sb); vm.runInContext(fs.readFileSync(new URL("../public/lab.js", import.meta.url), "utf8"), sb);
assert(sb.window.pLab(["lab"]).includes("#/lab/patologi"));
for (const [k, s] of [["cxr", "cxr-classification"], ["kasus", "similar-case-search"], ["pedoman", "clinical-guideline-search"], ["patologi", "path-demo"]]) assert(sb.window.pLab(["lab", k]).includes("https://google-embeddinggemma-biomed-" + s + ".hf.space"));
console.log("Tes Lab lulus");
