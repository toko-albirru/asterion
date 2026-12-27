import fs from "node:fs"; import vm from "node:vm"; import assert from "node:assert";
const sb = { window: {} }; vm.createContext(sb); vm.runInContext(fs.readFileSync(new URL("../public/lab.js", import.meta.url), "utf8"), sb);
const h = sb.window.pLab(["lab"]); assert(h.includes("href='/demo/kasus/'") && h.includes("href='/demo/pedoman/'") && h.includes("#/lab/patologi"));
for (const d of ["kasus", "pedoman"]) assert(fs.existsSync(new URL("../public/demo/" + d + "/index.html", import.meta.url)));
console.log("Tes Lab lulus");
