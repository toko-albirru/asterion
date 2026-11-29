// Menghasilkan migrations/0005_parasitologi.sql dari PS_DDL (satu sumber kebenaran di src/parasito.js).
import fs from "node:fs";
import { PS_DDL } from "../src/parasito.js";
const head = "-- ASTERION — PARASITOLOGI (D1, binding: DB). Dibuat otomatis dari src/parasito.js (PS_DDL).\n-- Aman dijalankan berulang (IF NOT EXISTS). Worker juga menjalankan DDL yang sama saat API pertama dipanggil.\n";
fs.writeFileSync(new URL("../migrations/0005_parasitologi.sql", import.meta.url), head + PS_DDL.join(";\n") + ";\n");
console.log("ok", PS_DDL.length, "pernyataan");
