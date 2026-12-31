// Menyalin data lokal (data/) ke Turso dan Vercel Blob: npm run online:push
// Kuncinya dibaca dari .env.turso: TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, dan
// BLOB_READ_WRITE_TOKEN (hanya perlu bila ada foto yang diunggah di komputer ini).
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { InStatement, Row } from "@libsql/client";
import { put } from "@vercel/blob";
import bcrypt from "bcryptjs";
import { migrate, openLocal, openTurso, UPLOADS_DIR } from "../lib/db.ts";

function stop(message: string): never {
  console.error(`Batal: ${message}`);
  process.exit(1);
}

const local = await openLocal();
const read = async (table: string) => (await local.execute(`SELECT * FROM ${table} ORDER BY id`)).rows;
const [users, properties, images] = [await read("users"), await read("properties"), await read("property_images")];

if (!users.length) stop("belum ada akun admin. Jalankan `npm run admin` dulu.");
for (const user of users) {
  if (await bcrypt.compare("password123", String(user.password))) {
    stop("kata sandi admin masih bawaan dan mudah ditebak. Ganti dulu dengan `npm run admin`, lalu ulangi.");
  }
}

const uploads = images.filter((image) => !/^https?:\/\//.test(String(image.image_url)));
if (uploads.length && !process.env.BLOB_READ_WRITE_TOKEN) {
  stop(`ada ${uploads.length} foto lokal. Isi BLOB_READ_WRITE_TOKEN di .env.turso.`);
}

const online = openTurso();
await migrate(online);
const { rows } = await online.execute(
  "SELECT (SELECT count(*) FROM users) + (SELECT count(*) FROM properties) AS total",
);
if (Number(rows[0].total)) stop("database online sudah berisi data, jadi tidak ditimpa.");

for (const image of uploads) {
  const name = String(image.image_url);
  const { url } = await put(`properti/${name}`, await readFile(join(UPLOADS_DIR, name)), {
    access: "public",
    cacheControlMaxAge: 31536000,
    allowOverwrite: true, // pemindahan yang terputus bisa diulang
  });
  image.image_url = url;
  console.log(`Foto ${uploads.indexOf(image) + 1}/${uploads.length} terunggah`);
}

const insert = (table: string) => (row: Row): InStatement => {
  const columns = Object.keys(row);
  return {
    sql: `INSERT INTO ${table} (${columns.map((column) => `"${column}"`).join()}) VALUES (${columns.map(() => "?").join()})`,
    args: columns.map((column) => row[column]),
  };
};
// Satu batch: tersalin semua, atau tidak sama sekali
await online.batch(
  [...users.map(insert("users")), ...properties.map(insert("properties")), ...images.map(insert("property_images"))],
  "write",
);
console.log(`Selesai: ${users.length} admin, ${properties.length} properti, ${images.length} foto tersalin ke Turso.`);
