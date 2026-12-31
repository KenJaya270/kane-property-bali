import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

/** Folder berisi seluruh data website: kane.sqlite dan uploads/. Cukup salin folder ini untuk cadangan. */
export const DATA_DIR = process.env.DATA_DIR || join(/*turbopackIgnore: true*/ process.cwd(), "data");
export const UPLOADS_DIR = join(/*turbopackIgnore: true*/ DATA_DIR, "uploads");

// Tambahkan langkah baru di akhir daftar; jangan mengubah langkah yang sudah pernah dijalankan
const MIGRATIONS = [
  `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password TEXT NOT NULL
  );

  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE properties (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    type TEXT NOT NULL,
    status TEXT NOT NULL,
    price REAL NOT NULL,
    price_unit TEXT NOT NULL,
    address TEXT NOT NULL,
    city TEXT NOT NULL,
    latitude REAL,
    longitude REAL,
    bedrooms INTEGER,
    bathrooms INTEGER,
    building_size REAL,
    land_size REAL,
    contact_name TEXT NOT NULL,
    contact_phone TEXT NOT NULL,
    contact_whatsapp TEXT NOT NULL,
    is_featured INTEGER NOT NULL DEFAULT 0,
    is_published INTEGER NOT NULL DEFAULT 1, -- 0 = draf, hanya terlihat di panel admin
    owner_name TEXT,                         -- owner_* dan internal_notes tidak pernah dikirim ke publik
    owner_phone TEXT,
    internal_notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT                          -- terisi = ada di tempat sampah
  );

  CREATE TABLE property_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,                 -- nama file di uploads/, atau URL lengkap
    is_cover INTEGER NOT NULL DEFAULT 0,
    "order" INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX property_images_property ON property_images(property_id);
  `,
];

function open() {
  mkdirSync(UPLOADS_DIR, { recursive: true });
  const db = new DatabaseSync(join(/*turbopackIgnore: true*/ DATA_DIR, "kane.sqlite"));
  db.exec("PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;");

  db.exec("BEGIN IMMEDIATE");
  try {
    const { user_version } = db.prepare("PRAGMA user_version").get() as { user_version: number };
    MIGRATIONS.slice(user_version).forEach((sql) => db.exec(sql));
    db.exec(`PRAGMA user_version = ${MIGRATIONS.length}`);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return db;
}

// Disimpan di globalThis supaya koneksi tidak dibuka ulang setiap kode berubah saat `npm run dev`
const cache = globalThis as { kaneDb?: DatabaseSync };

export function getDb() {
  return (cache.kaneDb ??= open());
}

export function transaction<T>(work: () => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
