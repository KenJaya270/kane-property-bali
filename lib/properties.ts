import { randomUUID } from "node:crypto";
import type { InStatement, InValue } from "@libsql/client";
import { getDb } from "@/lib/db";
import { HttpError, invalid } from "@/lib/http";
import { deleteUploads, isUpload } from "@/lib/uploads";
import {
  AdminProperty, Paginated, Property, PROPERTY_STATUSES, PropertyImage, PropertyStatus,
} from "@/utils/property";
import { propertySchema } from "@/utils/property-schema";

type Row = Record<string, InValue>;
type ImageRow = { id: number; property_id: string; image_url: string; is_cover: number; order: number };

interface Condition {
  sql: string;
  values: InValue[];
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

const MAX_NEW_IMAGES = 20;

async function query(sql: string, args: InValue[] = []): Promise<Row[]> {
  return (await (await getDb()).execute({ sql, args })).rows as unknown as Row[];
}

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

async function imagesOf(ids: InValue[]): Promise<ImageRow[]> {
  if (!ids.length) return [];
  const marks = ids.map(() => "?").join();
  const rows = await query(`SELECT * FROM property_images WHERE property_id IN (${marks}) ORDER BY "order", id`, ids);
  return rows as unknown as ImageRow[];
}

async function withImages<T>(rows: Row[], map: (row: Row, images: ImageRow[]) => T): Promise<T[]> {
  const images = await imagesOf(rows.map((row) => row.id));
  return rows.map((row) => map(row, images.filter((image) => image.property_id === row.id)));
}

const where = (conditions: Condition[]) => ({
  sql: conditions.map(({ sql }) => `(${sql})`).join(" AND ") || "1",
  values: conditions.flatMap(({ values }) => values),
});

/** Filter yang dipakai bersama oleh halaman publik dan admin. */
function filters(params: URLSearchParams): Condition[] {
  const conditions: Condition[] = [];
  const add = (sql: string, ...values: InValue[]) => conditions.push({ sql, values });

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

async function paginate<T>(
  conditions: Condition[],
  params: URLSearchParams,
  { perPage, maxPerPage }: { perPage: number; maxPerPage: number },
  map: (row: Row, images: ImageRow[]) => T,
): Promise<Paginated<T> & { per_page: number }> {
  const integer = (key: string, fallback: number) => {
    const value = params.get(key);
    return value && Number.isSafeInteger(Number(value)) ? Number(value) : fallback;
  };

  const size = Math.min(Math.max(integer("per_page", perPage), 1), maxPerPage);
  const page = Math.min(Math.max(integer("page", 1), 1), 1_000_000);
  const offset = (page - 1) * size;
  const sort = params.get("sort") ?? "";
  const order = Object.hasOwn(SORTS, sort) ? SORTS[sort] : SORTS.latest;

  const { sql, values } = where(conditions);
  const [counted, found] = await (await getDb()).batch(
    [
      { sql: `SELECT count(*) AS total FROM properties WHERE ${sql}`, args: values },
      { sql: `SELECT * FROM properties WHERE ${sql} ORDER BY ${order}, id LIMIT ? OFFSET ?`, args: [...values, size, offset] },
    ],
    "read",
  );
  const total = Number(counted.rows[0].total);
  const rows = found.rows as unknown as Row[];

  return {
    data: await withImages(rows, map),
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

export async function findPublic(slug: string): Promise<Property | null> {
  const [row] = await query(
    "SELECT * FROM properties WHERE slug = ? AND is_published = 1 AND deleted_at IS NULL", [slug],
  );
  return row ? toPublic(row, await imagesOf([row.id])) : null;
}

/** Daftar kota untuk dropdown filter, mengikuti data yang tayang. */
export async function publicCities(): Promise<string[]> {
  const { sql, values } = where(publicFilters(new URLSearchParams()));
  const rows = await query(`SELECT DISTINCT city FROM properties WHERE ${sql} ORDER BY city`, values);
  return rows.map((row) => String(row.city));
}

/** Batas atas slider harga, mengikuti filter status, tipe, dan kota yang sedang dipilih. */
export async function publicMaxPrice(params: URLSearchParams): Promise<number> {
  const scope = new URLSearchParams(["status", "type", "city"].map((key) => [key, params.get(key) ?? ""]));
  const { sql, values } = where(publicFilters(scope));
  const [row] = await query(`SELECT max(price) AS max FROM properties WHERE ${sql}`, values);
  return Number(row.max ?? 0);
}

export function listAdmin(params: URLSearchParams) {
  const conditions = filters(params);
  conditions.push({ sql: `deleted_at IS ${toBoolean(params.get("trashed")) ? "NOT NULL" : "NULL"}`, values: [] });
  const published = params.get("is_published");
  if (published) conditions.push({ sql: "is_published = ?", values: [toBoolean(published) ? 1 : 0] });
  return paginate(conditions, params, { perPage: 10, maxPerPage: 100 }, toAdmin);
}

export async function adminStats() {
  const countBy = (column: "status" | "type") =>
    `SELECT ${column} AS name, count(*) AS total FROM properties WHERE deleted_at IS NULL GROUP BY ${column}`;

  const [counts, byStatus, byType, cities] = await (await getDb()).batch(
    [
      `SELECT coalesce(sum(deleted_at IS NULL), 0) AS total,
              coalesce(sum(deleted_at IS NULL AND is_published = 0), 0) AS drafts,
              coalesce(sum(deleted_at IS NULL AND is_featured = 1), 0) AS featured,
              coalesce(sum(deleted_at IS NOT NULL), 0) AS trashed
       FROM properties`,
      countBy("status"),
      countBy("type"),
      "SELECT DISTINCT city FROM properties WHERE deleted_at IS NULL ORDER BY city",
    ],
    "read",
  );

  return {
    ...counts.rows[0],
    by_status: Object.fromEntries(byStatus.rows.map((row) => [row.name, row.total])),
    by_type: Object.fromEntries(byType.rows.map((row) => [row.name, row.total])),
    cities: cities.rows.map((row) => row.city),
    recent: (await listAdmin(new URLSearchParams({ per_page: "5" }))).data,
  };
}

async function findRow(id: string, trashed = false): Promise<Row> {
  const [row] = await query(
    `SELECT * FROM properties WHERE id = ? AND deleted_at IS ${trashed ? "NOT NULL" : "NULL"}`, [id],
  );
  if (!row) throw new HttpError(404, "Properti tidak ditemukan.");
  return row;
}

export async function findAdmin(id: string): Promise<AdminProperty> {
  return toAdmin(await findRow(id), await imagesOf([id]));
}

/* ---------- Mengubah ---------- */

async function uniqueSlug(name: string, id: string): Promise<string> {
  const base =
    name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "properti";
  // Termasuk yang ada di tempat sampah, karena slug unik di database
  const rows = await query("SELECT slug FROM properties WHERE (slug = ? OR slug LIKE ?) AND id <> ?", [base, `${base}-%`, id]);
  const taken = new Set(rows.map((row) => row.slug));
  let slug = base;
  for (let i = 1; taken.has(slug); i++) slug = `${base}-${i}`;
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
  const existing = id ? await findRow(id) : null;
  const data = parseProperty(form);
  const propertyId = id ?? randomUUID();
  const images = await planImages(form, propertyId);

  const now = new Date().toISOString();
  const row: Row = { ...data, updated_at: now };
  if (existing?.name !== data.name) row.slug = await uniqueSlug(String(data.name), propertyId);
  if (!existing) Object.assign(row, { id: propertyId, created_at: now });

  // Nama kolom berasal dari propertySchema dan kode di atas, bukan dari kiriman pengguna
  const columns = Object.keys(row);
  const save = existing
    ? {
        sql: `UPDATE properties SET ${columns.map((column) => `${column} = ?`).join()} WHERE id = ?`,
        args: [...Object.values(row), propertyId],
      }
    : {
        sql: `INSERT INTO properties (${columns.join()}) VALUES (${columns.map(() => "?").join()})`,
        args: Object.values(row),
      };

  // Satu batch: tersimpan semua, atau tidak sama sekali
  await (await getDb()).batch([save, ...images.statements], "write");

  await deleteUploads(images.removed); // file lama baru dihapus setelah data berhasil disimpan
  return findAdmin(propertyId);
}

/** Menyusun perubahan foto: hapus, tambah, urutkan, dan tentukan cover. */
async function planImages(form: FormData, propertyId: string) {
  const added = form.getAll("images[]").map(String);
  if (added.length > MAX_NEW_IMAGES) throw invalid("images", `Maksimal ${MAX_NEW_IMAGES} foto baru sekali simpan.`);
  if (!added.every(isUpload)) throw invalid("images", "Foto tidak valid.");

  const current = await imagesOf([propertyId]);
  const deletedIds = form.getAll("deleted_images[]").map(Number);
  const removed = current.filter((image) => deletedIds.includes(image.id));

  // `ref` memakai bentuk yang sama dengan image_order[]: id foto lama, atau "new:N" untuk images[N]
  const images: { ref: string; url: string; id?: number; wasCover?: boolean }[] = [
    ...current
      .filter((image) => !removed.includes(image))
      .map((image) => ({ ref: String(image.id), url: image.image_url, id: image.id, wasCover: !!image.is_cover })),
    ...added.map((url, i) => ({ ref: `new:${i}`, url })),
  ];
  const order = form.getAll("image_order[]").map(String);
  const position = (ref: string) => (order.includes(ref) ? order.indexOf(ref) : order.length);
  images.sort((a, b) => position(a.ref) - position(b.ref));

  // Selalu tepat satu cover: pilihan admin, cover lama, atau foto pertama
  const cover =
    images.find((image) => image.ref === `new:${form.get("cover_new_index")}`) ??
    images.find((image) => image.ref === form.get("cover_image_id")) ??
    images.find((image) => image.wasCover) ??
    images[0];

  const statements: InStatement[] = [
    ...removed.map((image) => ({ sql: "DELETE FROM property_images WHERE id = ?", args: [image.id] })),
    ...images.map((image, i) =>
      image.id
        ? { sql: 'UPDATE property_images SET "order" = ?, is_cover = ? WHERE id = ?', args: [i, image === cover ? 1 : 0, image.id] }
        : {
            sql: 'INSERT INTO property_images (property_id, image_url, "order", is_cover) VALUES (?, ?, ?, ?)',
            args: [propertyId, image.url, i, image === cover ? 1 : 0],
          },
    ),
  ];
  return { statements, removed: removed.map((image) => image.image_url) };
}

/** Ubah cepat dari tabel: status, unggulan, tayang/draf. */
export async function quickUpdate(id: string, input: Record<string, unknown>): Promise<AdminProperty> {
  await findRow(id);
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
    const columns = Object.keys(changes).map((column) => `${column} = ?`).join();
    await query(`UPDATE properties SET ${columns} WHERE id = ?`, [...Object.values(changes), id]);
  }
  return findAdmin(id);
}

export async function trashProperty(id: string) {
  await findRow(id);
  await query("UPDATE properties SET deleted_at = ? WHERE id = ?", [new Date().toISOString(), id]);
}

export async function restoreProperty(id: string): Promise<AdminProperty> {
  await findRow(id, true);
  await query("UPDATE properties SET deleted_at = NULL WHERE id = ?", [id]);
  return findAdmin(id);
}

/** Hanya dari tempat sampah, supaya listing aktif tidak terhapus permanen dalam satu langkah. */
export async function deleteForever(id: string) {
  await findRow(id, true);
  const images = await imagesOf([id]);
  await (await getDb()).batch(
    [
      { sql: "DELETE FROM property_images WHERE property_id = ?", args: [id] },
      { sql: "DELETE FROM properties WHERE id = ?", args: [id] },
    ],
    "write",
  );
  await deleteUploads(images.map((image) => image.image_url));
}
