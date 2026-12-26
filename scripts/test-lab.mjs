import fs from "node:fs"; import vm from "node:vm"; import assert from "node:assert";
const sb = { window: {}, document: { getElementById: () => null, createElement: () => ({}), head: { appendChild() {} }, addEventListener() {} } };
vm.createContext(sb); vm.runInContext(fs.readFileSync(new URL("../public/lab.js", import.meta.url), "utf8"), sb);
const C = sb.window.LAB_CORE, img = (f) => { const d = []; for (let i = 0; i < 1024; i++) { const v = f(i % 32, i >> 5); d.push(v, v, v, 255); } return C.embed(d); };
const a = img((x) => x * 8), b = img((x, y) => y * 8);
assert(Math.abs(C.cos(a, a) - 1) < 1e-6);
assert.equal(C.classify(a, [{ label: "A", vec: a }, { label: "B", vec: b }])[0].label, "A");
assert.equal(C.outliers([[1], [1], [1], [9]])[3], 1);
assert.equal(C.search("tanda bahaya dbd", [{ title: "Dengue", text: "tanda bahaya" }, { title: "TB", text: "batuk" }])[0].doc.title, "Dengue");
for (const v of ["", "cxr", "kasus", "pedoman", "patologi"]) assert(sb.window.pLab(["lab", v]).includes("id='lab'"));
console.log("Tes Lab lulus");
// jalur model asli dengan mesin palsu
sb.window.pLab(["lab", "pedoman"]); C.state.engine = { computeEmbedding: async (x) => ({ embedding: /dengue/i.test(x) ? [1, 0] : [0, 1] }) };
let click; sb.document.addEventListener = (t, f) => { if (t === "click") click = f; }; sb.window.__labBound = 0; const el = { innerHTML: "" }; sb.document.getElementById = () => el; sb.window.pLab(["lab", "pedoman"]);
const btn = { hasAttribute: (a) => a === "data-q", getAttribute: () => "dengue", closest() { return this; } };
click({ target: btn }); await new Promise((r) => setTimeout(r, 20));
assert.equal(C.state.hits[0].doc.title, "Demam dengue"); console.log("Tes jalur model (mesin palsu) lulus");
