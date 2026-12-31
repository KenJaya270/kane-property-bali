import { randomUUID } from "node:crypto";
import type { SQLInputValue } from "node:sqlite";
import { getDb, transaction } from "@/lib/db";
import { HttpError, invalid } from "@/lib/http";
import { deleteUploads, saveUploads } from "@/lib/uploads";
import {
  AdminProperty, Paginated, Property, PROPERTY_STATUSES, PropertyImage, PropertyStatus,
} from "@/utils/property";
import { propertySchema } from "@/utils/property-schema";

type Row = Record<string, SQLInputValue>;
type ImageRow = { id: number; property_id: string; image_url: string; is_cover: number; order: number };

interface Condition {
  sql: string;
  values: SQLInputValue[];
}

/** Transaksi sudah selesai: tidak tampil di galeri publik kecuali diminta lewat filter status. */
const CLOSED = "('terjual', 'tersewa')";

const SORTS: Record<string, string> = {
  latest: "created_at DESC",
  oldest: "created_at",
  price_asc: "price",
  price_desc: "price DESC",
  name_asc: "name COLLATE NOCASE",
  name_desc: "name COLLATE NOCASE DESC",
};

const isExternal = (url: string) => /^https?:\/\//.test(url);
const toBoolean = (value: unknown) => ["1", "true"].includes(String(value));

/* ---------- Membaca ---------- */

/** Bentuk data untuk publik. Jangan menambahkan data internal di sini. */
function toPublic(row: Row, images: ImageRow[]): Property {
  const list: PropertyImage[] = images.map((image) => ({
    id: image.id,
    image_url: isExternal(image.image_url) ? image.image_url : `/media/${image.image_url}`,
    is_cover: !!image.is_cover,
    order: image.order,
  }));

  return {
    id: row.id, name: row.name, slug: row.slug, description: row.description, type: row.type, status: row.status,
    price: row.price, price_unit: row.price_unit, address: row.address, city: row.city,
    latitude: row.latitude, longitude: row.longitude, bedrooms: row.bedrooms, bathrooms: row.bathrooms,
    building_size: row.building_size, land_size: row.land_size,
    contact_name: row.contact_name, contact_phone: row.contact_phone, contact_whatsapp: row.contact_whatsapp,
    is_featured: !!row.is_featured, created_at: row.created_at, updated_at: row.updated_at,
    cover_image: (list.find((image) => image.is_cover) ?? list[0])?.image_url ?? null,
    images: list,
  } as Property;
}

function toAdmin(row: Row, images: ImageRow[]): AdminProperty {
  return {
    ...toPublic(row, images),
    is_published: !!row.is_published,
    owner_name: row.owner_name,
    owner_phone: row.owner_phone,
    internal_notes: row.internal_notes,
    deleted_at: row.deleted_at,
  } as AdminProperty;
}

function imagesOf(ids: SQLInputValue[]): ImageRow[] {
  return getDb()
    .prepare(`SELECT * FROM property_images WHERE property_id IN (${ids.map(() => "?").join()}) ORDER BY "order", id`)
    .all(...ids) as unknown as ImageRow[];
}

function withImages<T>(rows: Row[], map: (row: Row, images: ImageRow[]) => T): T[] {
  const images = imagesOf(rows.map((row) => row.id));
  return rows.map((row) => map(row, images.filter((image) => image.property_id === row.id)));
}

const where = (conditions: Condition[]) => ({
  sql: conditions.map(({ sql }) => `(${sql})`).join(" AND ") || "1",
  values: conditions.flatMap(({ values }) => values),
});

/** Filter yang dipakai bersama oleh halaman publik dan admin. */
function filters(params: URLSearchParams): Condition[] {
  const conditions: Condition[] = [];
  const add = (sql: string, ...values: SQLInputValue[]) => conditions.push({ sql, values });

  const search = params.get("search")?.trim();
  if (search) {
    // Cari teks apa adanya: % dan _ bukan wildcard
    const term = `%${search.replace(/[!%_]/g, "!$&")}%`;
    add("name LIKE ? ESCAPE '!' OR address LIKE ? ESCAPE '!' OR city LIKE ? ESCAPE '!'", term, term, term);
  }

  for (const column of ["type", "status"]) {
    const values = (params.get(column) ?? "").split(",").filter(Boolean);
    if (values.length) add(`${column} IN (${values.map(() => "?").join()})`, ...values);
  }

  const city = params.get("city");
  if (city) add("city = ?", city);

  for (const [key, operator] of [["min_price", ">="], ["max_price", "<="]]) {
    const value = params.get(key);
    if (value && Number.isFinite(Number(value))) add(`price ${operator} ?`, Number(value));
  }

  const featured = params.get("is_featured");
  if (featured) add("is_featured = ?", toBoolean(featured) ? 1 : 0);

  return conditions;
}

/** Yang boleh dilihat publik: tayang, tidak di tempat sampah, dan belum terjual/tersewa. */
function publicFilters(params: URLSearchParams): Condition[] {
  const visible: Condition[] = [{ sql: "is_published = 1 AND deleted_at IS NULL", values: [] }];
  if (!params.get("status")) visible.push({ sql: `status NOT IN ${CLOSED}`, values: [] });
  return [...visible, ...filters(params)];
}

function paginate<T>(
  conditions: Condition[],
  params: URLSearchParams,
  { perPage, maxPerPage }: { perPage: number; maxPerPage: number },
  map: (row: Row, images: ImageRow[]) => T,
): Paginated<T> & { per_page: number } {
  const db = getDb();
  const integer = (key: string, fallback: number) => {
    const value = params.get(key);
    return value && Number.isSafeInteger(Number(value)) ? Number(value) : fallback;
  };

  const { sql, values } = where(conditions);
  const { total } = db.prepare(`SELECT count(*) AS total FROM properties WHERE ${sql}`).get(...values) as { total: number };

  const size = Math.min(Math.max(integer("per_page", perPage), 1), maxPerPage);
  const page = Math.min(Math.max(integer("page", 1), 1), 1_000_000);
  const offset = (page - 1) * size;
  const sort = params.get("sort") ?? "";
  const order = Object.hasOwn(SORTS, sort) ? SORTS[sort] : SORTS.latest;

  const rows = db
    .prepare(`SELECT * FROM properties WHERE ${sql} ORDER BY ${order}, id LIMIT ? OFFSET ?`)
    .all(...values, size, offset);

  return {
    data: withImages(rows as Row[], map),
    total,
    per_page: size,
    current_page: page,
    last_page: Math.max(Math.ceil(total / size), 1),
    from: rows.length ? offset + 1 : null,
    to: rows.length ? offset + rows.length : null,
  };
}

export const listPublic = (params: URLSearchParams) =>
  paginate(publicFilters(params), params, { perPage: 9, maxPerPage: 50 }, toPublic);

export function findPublic(slug: string): Property | null {
  const row = getDb()
    .prepare("SELECT * FROM properties WHERE slug = ? AND is_published = 1 AND deleted_at IS NULL")
    .get(slug) as Row | undefined;
  return row ? toPublic(row, imagesOf([row.id])) : null;
}

/** Daftar kota untuk dropdown filter, mengikuti data yang tayang. */
export function publicCities(): string[] {
  const { sql, values } = where(publicFilters(new URLSearchParams()));
  return getDb()
    .prepare(`SELECT DISTINCT city FROM properties WHERE ${sql} ORDER BY city`)
    .all(...values)
    .map((row) => row.city as string);
}

/** Batas atas slider harga, mengikuti filter status, tipe, dan kota yang sedang dipilih. */
export function publicMaxPrice(params: URLSearchParams): number {
  const scope = new URLSearchParams(["status", "type", "city"].map((key) => [key, params.get(key) ?? ""]));
  const { sql, values } = where(publicFilters(scope));
  const row = getDb().prepare(`SELECT max(price) AS max FROM properties WHERE ${sql}`).get(...values);
  return (row?.max as number | null) ?? 0;
}

export function listAdmin(params: URLSearchParams) {
  const conditions = filters(params);
  conditions.push({ sql: `deleted_at IS ${toBoolean(params.get("trashed")) ? "NOT NULL" : "NULL"}`, values: [] });
  const published = params.get("is_published");
  if (published) conditions.push({ sql: "is_published = ?", values: [toBoolean(published) ? 1 : 0] });
  return paginate(conditions, params, { perPage: 10, maxPerPage: 100 }, toAdmin);
}

export function adminStats() {
  const db = getDb();
  const count = (condition: string) =>
    (db.prepare(`SELECT count(*) AS total FROM properties WHERE ${condition}`).get() as { total: number }).total;
  const countBy = (column: "status" | "type") =>
    Object.fromEntries(
      db
        .prepare(`SELECT ${column} AS name, count(*) AS total FROM properties WHERE deleted_at IS NULL GROUP BY ${column}`)
        .all()
        .map((row) => [row.name, row.total]),
    );

  return {
    total: count("deleted_at IS NULL"),
    drafts: count("deleted_at IS NULL AND is_published = 0"),
    featured: count("deleted_at IS NULL AND is_featured = 1"),
    trashed: count("deleted_at IS NOT NULL"),
    by_status: countBy("status"),
    by_type: countBy("type"),
    cities: db
      .prepare("SELECT DISTINCT city FROM properties WHERE deleted_at IS NULL ORDER BY city")
      .all()
      .map((row) => row.city),
    recent: listAdmin(new URLSearchParams({ per_page: "5" })).data,
  };
}

function findRow(id: string, trashed = false): Row {
  const row = getDb()
    .prepare(`SELECT * FROM properties WHERE id = ? AND deleted_at IS ${trashed ? "NOT NULL" : "NULL"}`)
    .get(id) as Row | undefined;
  if (!row) throw new HttpError(404, "Properti tidak ditemukan.");
  return row;
}

export const findAdmin = (id: string) => toAdmin(findRow(id), imagesOf([id]));

/* ---------- Mengubah ---------- */

function uniqueSlug(name: string, id: string): string {
  const base =
    name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "properti";
  // Termasuk yang ada di tempat sampah, karena slug unik di database
  const taken = getDb().prepare("SELECT 1 FROM properties WHERE slug = ? AND id <> ?");
  let slug = base;
  for (let i = 1; taken.get(slug, id); i++) slug = `${base}-${i}`;
  return slug;
}

function parseProperty(form: FormData): Row {
  const input: Record<string, unknown> = {};
  for (const key of Object.keys(propertySchema.shape)) {
    const value = form.get(key);
    input[key] = key.startsWith("is_") ? toBoolean(value) : typeof value === "string" ? value : "";
  }

  const result = propertySchema.safeParse(input);
  if (!result.success) {
    const errors: Record<string, string[]> = {};
    for (const issue of result.error.issues) (errors[String(issue.path[0])] ??= []).push(issue.message);
    throw new HttpError(422, result.error.issues[0].message, errors);
  }

  const data = result.data;
  return {
    ...data,
    is_featured: data.is_featured ? 1 : 0,
    is_published: data.is_published ? 1 : 0,
    owner_name: data.owner_name || null,
    owner_phone: data.owner_phone || null,
    internal_notes: data.internal_notes || null,
  };
}

/** Tambah (tanpa `id`) atau edit properti beserta fotonya. */
export async function saveProperty(form: FormData, id?: string): Promise<AdminProperty> {
  if (id) findRow(id);
  const data = parseProperty(form);
  const files = await saveUploads(form.getAll("images[]"));
  const propertyId = id ?? randomUUID();
  const now = new Date().toISOString();

  let removed: ImageRow[];
  try {
    removed = transaction(() => {
      const existing = id ? findRow(id) : null;
      const row: Row = { ...data, updated_at: now };
      if (existing?.name !== data.name) row.slug = uniqueSlug(String(data.name), propertyId);
      if (!existing) Object.assign(row, { id: propertyId, created_at: now });

      // Nama kolom berasal dari propertySchema dan kode di atas, bukan dari kiriman pengguna
      const columns = Object.keys(row);
      const sql = existing
        ? `UPDATE properties SET ${columns.map((column) => `${column} = ?`).join()} WHERE id = ?`
        : `INSERT INTO properties (${columns.join()}) VALUES (${columns.map(() => "?").join()})`;
      getDb().prepare(sql).run(...Object.values(row), ...(existing ? [propertyId] : []));

      return syncImages(form, propertyId, files);
    });
  } catch (error) {
    await deleteUploads(files); // jangan tinggalkan file yatim bila penyimpanan gagal
    throw error;
  }

  // File lama baru dihapus setelah transaksi berhasil
  await deleteFilesOf(removed);
  return findAdmin(propertyId);
}

/** Mengembalikan foto yang dihapus. */
function syncImages(form: FormData, propertyId: string, files: string[]): ImageRow[] {
  const db = getDb();
  const deletedIds = form.getAll("deleted_images[]").map(Number);
  const removed = imagesOf([propertyId]).filter((image) => deletedIds.includes(image.id));
  removed.forEach((image) => db.prepare("DELETE FROM property_images WHERE id = ?").run(image.id));

  const lastOrder = Math.max(-1, ...imagesOf([propertyId]).map((image) => image.order));
  const insert = db.prepare('INSERT INTO property_images (property_id, image_url, "order") VALUES (?, ?, ?)');
  const createdIds = files.map((file, i) => Number(insert.run(propertyId, file, lastOrder + 1 + i).lastInsertRowid));

  // Isi image_order[]: id foto lama, atau "new:N" untuk foto ke-N yang baru diunggah
  const reorder = db.prepare('UPDATE property_images SET "order" = ? WHERE id = ? AND property_id = ?');
  form.getAll("image_order[]").map(String).forEach((ref, order) => {
    const imageId = ref.startsWith("new:") ? createdIds[Number(ref.slice(4))] : Number(ref);
    if (Number.isSafeInteger(imageId)) reorder.run(order, imageId, propertyId);
  });

  // Selalu tepat satu cover: pilihan admin, cover lama, atau foto pertama
  const images = imagesOf([propertyId]);
  const newCover = form.get("cover_new_index");
  const cover =
    images.find((image) => newCover !== null && image.id === createdIds[Number(newCover)]) ??
    images.find((image) => image.id === Number(form.get("cover_image_id"))) ??
    images.find((image) => image.is_cover) ??
    images[0];
  if (cover) db.prepare("UPDATE property_images SET is_cover = (id = ?) WHERE property_id = ?").run(cover.id, propertyId);

  return removed;
}

const deleteFilesOf = (images: ImageRow[]) =>
  deleteUploads(images.map((image) => image.image_url).filter((url) => !isExternal(url)));

/** Ubah cepat dari tabel: status, unggulan, tayang/draf. */
export function quickUpdate(id: string, input: Record<string, unknown>): AdminProperty {
  findRow(id);
  const changes: Row = {};

  if (input.status !== undefined) {
    if (!PROPERTY_STATUSES.includes(input.status as PropertyStatus)) throw invalid("status", "Status tidak valid.");
    changes.status = input.status as string;
  }
  for (const key of ["is_featured", "is_published"]) {
    if (input[key] === undefined) continue;
    if (typeof input[key] !== "boolean") throw invalid(key, "Nilai harus ya atau tidak.");
    changes[key] = input[key] ? 1 : 0;
  }

  if (Object.keys(changes).length) {
    changes.updated_at = new Date().toISOString();
    getDb()
      .prepare(`UPDATE properties SET ${Object.keys(changes).map((column) => `${column} = ?`).join()} WHERE id = ?`)
      .run(...Object.values(changes), id);
  }
  return findAdmin(id);
}

export function trashProperty(id: string) {
  findRow(id);
  getDb().prepare("UPDATE properties SET deleted_at = ? WHERE id = ?").run(new Date().toISOString(), id);
}

export function restoreProperty(id: string): AdminProperty {
  findRow(id, true);
  getDb().prepare("UPDATE properties SET deleted_at = NULL WHERE id = ?").run(id);
  return findAdmin(id);
}

/** Hanya dari tempat sampah, supaya listing aktif tidak terhapus permanen dalam satu langkah. */
export async function deleteForever(id: string) {
  findRow(id, true);
  const images = imagesOf([id]);
  getDb().prepare("DELETE FROM properties WHERE id = ?").run(id);
  await deleteFilesOf(images);
}
