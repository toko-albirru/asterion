-- OPSIONAL & TIDAK DAPAT DIBATALKAN: membuang tabel modul Farmakologi yang sudah dihapus dari aplikasi.
-- Cadangkan dulu bila perlu:  npx wrangler d1 export asterion --remote --output=cadangan.sql
-- Jalankan:                   npx wrangler d1 execute asterion --remote --file=scripts/hapus-tabel-farmako.sql
PRAGMA defer_foreign_keys = on;
DROP TABLE IF EXISTS fm_inter_members;
DROP TABLE IF EXISTS fm_drug_cat;
DROP TABLE IF EXISTS fm_drug_facts;
DROP TABLE IF EXISTS fm_drug_names;
DROP TABLE IF EXISTS fm_drug_xref;
DROP TABLE IF EXISTS fm_inter;
DROP TABLE IF EXISTS fm_materials;
DROP TABLE IF EXISTS fm_bookmarks;
DROP TABLE IF EXISTS fm_progress;
DROP TABLE IF EXISTS fm_recent;
DROP TABLE IF EXISTS fm_usul;
DROP TABLE IF EXISTS fm_tr;
DROP TABLE IF EXISTS fm_audit;
DROP TABLE IF EXISTS fm_sources;
DROP TABLE IF EXISTS fm_sync_log;
DROP TABLE IF EXISTS fm_sync_state;
DROP TABLE IF EXISTS fm_meta;
DROP TABLE IF EXISTS fm_drugs;
DROP TABLE IF EXISTS fm_categories;
DROP TABLE IF EXISTS fm_questions;
DROP TABLE IF EXISTS fm_game;
