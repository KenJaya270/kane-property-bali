import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { type Client, createClient } from "@libsql/client";

/** Tanpa Turso, seluruh data ada di folder ini: kane.sqlite dan uploads/. Cukup salin untuk cadangan. */
export const DATA_DIR = process.env.DATA_DIR || join(/*turbopackIgnore: true*/ process.cwd(), "data");
export const UPLOADS_DIR = join(/*turbopackIgnore: true*/ DATA_DIR, "uploads");

// Tambahkan langkah baru di akhir daftar; jangan mengubah langkah yang sudah pernah dijalankan
const MIGRATIONS = [
  [
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS properties (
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
    )`,
    `CREATE TABLE IF NOT EXISTS property_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      image_url TEXT NOT NULL,                 -- nama file di uploads/, atau URL lengkap
      is_cover INTEGER NOT NULL DEFAULT 0,
      "order" INTEGER NOT NULL DEFAULT 0
    )`,
    "CREATE INDEX IF NOT EXISTS property_images_property ON property_images(property_id)",
  ],
  [
    `CREATE TABLE rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      reset_at INTEGER NOT NULL
    )`,
  ],
];

export async function migrate(client: Client) {
  await client.execute("CREATE TABLE IF NOT EXISTS migrations (version INTEGER PRIMARY KEY)");
  const { rows } = await client.execute("SELECT coalesce(max(version), 0) AS version FROM migrations");
  for (let version = Number(rows[0].version) + 1; version <= MIGRATIONS.length; version++) {
    await client.batch(
      [...MIGRATIONS[version - 1], { sql: "INSERT INTO migrations (version) VALUES (?)", args: [version] }], "write",
    );
  }
}

/** Database lokal di data/kane.sqlite; tabelnya dibuat dan diperbarui otomatis. */
export async function openLocal(): Promise<Client> {
  mkdirSync(UPLOADS_DIR, { recursive: true });
  const file = join(/*turbopackIgnore: true*/ DATA_DIR, "kane.sqlite");
  const client = createClient({ url: pathToFileURL(file).href, timeout: 5000 });
  await migrate(client);
  return client;
}

/** Turso; tabelnya dibuat dan diperbarui lewat `npm run online:push`, bukan setiap server menyala. */
export function openTurso(): Client {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) throw new Error("TURSO_DATABASE_URL belum diisi.");
  return createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
}

// Disimpan di globalThis supaya koneksi tidak dibuka ulang setiap kode berubah saat `npm run dev`
const cache = globalThis as { dbClient?: Promise<Client> };

export function getDb(): Promise<Client> {
  // Disk di Vercel tidak permanen, jadi di sana wajib memakai Turso
  const useTurso = process.env.TURSO_DATABASE_URL || process.env.VERCEL;
  return (cache.dbClient ??= (async () => (useTurso ? openTurso() : openLocal()))().catch((error) => {
    cache.dbClient = undefined; // coba lagi di permintaan berikutnya
    throw error;
  }));
}
