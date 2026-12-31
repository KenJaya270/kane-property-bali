// Menguji API lewat server sungguhan dengan database sementara: npm test (setelah npm run build)
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import bcrypt from "bcryptjs";

const PORT = 3987;
const URL_ROOT = `http://localhost:${PORT}`;
const dataDir = mkdtempSync(join(tmpdir(), "kane-test-"));
const uploads = join(dataDir, "uploads");

process.env.DATA_DIR = dataDir; // harus diisi sebelum lib/db.ts dimuat
const { openLocal } = await import("../lib/db.ts");
const db = await openLocal();

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64",
);
const photo = (content: Buffer = PNG) => new File([new Uint8Array(content)], "foto.png", { type: "image/png" });

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
  // Selalu memakai database sementara, walaupun variabel Turso atau Blob sedang terisi
  env: { ...process.env, DATA_DIR: dataDir, TURSO_DATABASE_URL: "", BLOB_READ_WRITE_TOKEN: "", BLOB_STORE_ID: "", VERCEL: "" },
  stdio: ["ignore", "ignore", "inherit"],
});

/** Mengunggah foto lewat API dan mengembalikan rujukannya. */
async function upload(image: File = photo()) {
  const body = new FormData();
  body.append("image", image);
  const result = await call("/admin/uploads", { method: "POST", body });
  assert.equal(result.status, 200, result.text);
  return result.body.ref as string;
}

let cookie = "";
let ip = 0;

async function call(path: string, options: RequestInit & { json?: unknown; guest?: boolean } = {}) {
  const { json, guest, ...init } = options;
  const headers = new Headers(init.headers);
  if (!guest) headers.set("Cookie", cookie);
  if (json !== undefined) headers.set("Content-Type", "application/json");
  const response = await fetch(`${URL_ROOT}/api${path}`, {
    ...init, headers, body: json === undefined ? init.body : JSON.stringify(json),
  });
  const text = await response.text();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: response.status, text, body: JSON.parse(text) as any, headers: response.headers };
}

async function login(password = "password") {
  const result = await call("/auth/login", {
    method: "POST", guest: true, json: { email: "Admin@Example.com", password },
    headers: { "x-forwarded-for": `10.0.0.${++ip}` }, // supaya tes tidak kena batas percobaan
  });
  return { ...result, cookie: result.headers.get("set-cookie")?.split(";")[0] ?? "" };
}

function form(overrides: Record<string, unknown> = {}) {
  const body = new FormData();
  const fields = {
    name: "Villa Uji", description: "Deskripsi villa uji", type: "villa", status: "dijual", price: 1_500_000_000,
    price_unit: "total", address: "Jl. Uji No. 1", city: "Ubud", contact_name: "Agen", contact_phone: "+62811",
    contact_whatsapp: "628111111", is_featured: "false", is_published: "true", ...overrides,
  };
  for (const [key, value] of Object.entries(fields)) {
    for (const item of Array.isArray(value) ? value : [value]) body.append(key, String(item));
  }
  return body;
}

async function create(overrides: Record<string, unknown> = {}) {
  const { status, body } = await call("/admin/properties", { method: "POST", body: form(overrides) });
  assert.equal(status, 201, JSON.stringify(body));
  return body;
}

const names = async (query: string) =>
  (await call(`/properties?${query}`, { guest: true })).body.data.map((p: { name: string }) => p.name);

before(async () => {
  await db.execute({
    sql: "INSERT INTO users (name, email, password) VALUES ('Admin', 'admin@example.com', ?)",
    args: [bcrypt.hashSync("password", 4)],
  });
  for (let i = 0; i < 60; i++) {
    if (await fetch(`${URL_ROOT}/api/cities`).then((r) => r.ok, () => false)) break;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  cookie = (await login()).cookie;
});

beforeEach(() => db.batch(["DELETE FROM property_images", "DELETE FROM properties"], "write"));

after(async () => {
  server.kill();
  await new Promise((resolve) => server.once("exit", resolve));
  db.close();
  try {
    rmSync(dataDir, { recursive: true, force: true });
  } catch {
    // Windows kadang masih mengunci file database; sisanya dibersihkan sistem di folder temp
  }
});

test("tamu ditolak di semua route admin", async () => {
  const { id } = await create();
  const routes = [
    ["GET", "/admin/stats"], ["GET", "/admin/properties"], ["POST", "/admin/properties"],
    ["GET", `/admin/properties/${id}`], ["POST", `/admin/properties/${id}`], ["PATCH", `/admin/properties/${id}`],
    ["DELETE", `/admin/properties/${id}`], ["POST", `/admin/properties/${id}/restore`],
    ["DELETE", `/admin/properties/${id}/force`], ["PUT", "/auth/password"], ["POST", "/admin/uploads"],
  ];
  for (const [method, path] of routes) {
    assert.equal((await call(path, { method, guest: true })).status, 401, `${method} ${path}`);
  }
  assert.equal((await fetch(`${URL_ROOT}/admin/dashboard`, { redirect: "manual" })).headers.get("location"), "/login");
  assert.equal((await call(`/admin/properties/${id}`)).status, 200);
});

test("login, cookie, kedaluwarsa, dan logout", async () => {
  assert.equal((await login("salah")).status, 422);
  const session = await login();
  assert.equal(session.status, 200);
  assert.match(session.headers.get("set-cookie") ?? "", /HttpOnly/i);

  const me = () => call("/admin/stats", { guest: true, headers: { Cookie: session.cookie } }).then((r) => r.status);
  assert.equal(await me(), 200);
  await call("/auth/logout", { method: "POST", guest: true, headers: { Cookie: session.cookie } });
  assert.equal(await me(), 401);

  const expired = await login();
  await db.execute("UPDATE sessions SET expires_at = '2020-01-01T00:00:00.000Z' WHERE rowid = (SELECT max(rowid) FROM sessions)");
  assert.equal((await call("/admin/stats", { guest: true, headers: { Cookie: expired.cookie } })).status, 401);
});

test("login dibatasi 10 kali per menit", async () => {
  const attempt = () =>
    call("/auth/login", {
      method: "POST", guest: true, json: { email: "x@example.com", password: "x" },
      headers: { "x-forwarded-for": "192.0.2.1" },
    }).then((r) => r.status);
  for (let i = 0; i < 10; i++) assert.equal(await attempt(), 422);
  assert.equal(await attempt(), 429);
});

test("ganti kata sandi mengeluarkan perangkat lain", async () => {
  const other = await login();
  const change = (current_password: string, password: string) =>
    call("/auth/password", { method: "PUT", json: { current_password, password, password_confirmation: password } });

  assert.equal((await change("salah", "rahasia-baru")).status, 422);
  assert.equal((await change("password", "pendek")).status, 422);
  assert.equal((await change("password", "rahasia-baru")).status, 200);
  assert.equal((await call("/admin/stats", { guest: true, headers: { Cookie: other.cookie } })).status, 401);
  assert.equal((await call("/admin/stats")).status, 200);
  assert.equal((await login("password")).status, 422);
  assert.equal((await login("rahasia-baru")).status, 200);
});

test("draf, sampah, dan data internal tidak terlihat publik", async () => {
  const shown = await create({ name: "Tayang", owner_name: "Pemilik Rahasia", owner_phone: "0811", internal_notes: "nego" });
  const draft = await create({ name: "Draf", is_published: "false" });
  const trashed = await create({ name: "Sampah" });
  await call(`/admin/properties/${trashed.id}`, { method: "DELETE" });

  assert.deepEqual(await names(""), ["Tayang"]);
  for (const { slug } of [draft, trashed]) {
    assert.equal((await call(`/properties/${slug}`, { guest: true })).status, 404);
    assert.equal((await fetch(`${URL_ROOT}/properties/${slug}`)).status, 404);
  }

  const pages = [`/api/properties`, `/api/properties/${shown.slug}`, `/properties/${shown.slug}`];
  for (const path of pages) {
    const text = await (await fetch(URL_ROOT + path)).text();
    assert.match(text, /Tayang/);
    assert.doesNotMatch(text, /Pemilik Rahasia|owner_|internal_notes|admin@example/);
  }
});

test("terjual hanya muncul bila difilter", async () => {
  await create({ name: "Dijual" });
  const sold = await create({ name: "Terjual", status: "terjual" });
  assert.deepEqual(await names(""), ["Dijual"]);
  assert.deepEqual(await names("status=terjual"), ["Terjual"]);
  assert.equal((await call(`/properties/${sold.slug}`, { guest: true })).status, 200);
});

test("filter, pencarian, urutan, dan halaman", async () => {
  await create({ name: "Villa A", city: "Ubud", price: 100 });
  await create({ name: "Ruko 50%", type: "ruko", city: "Sanur", price: 200, address: "Jl. Mawar" });
  await create({ name: "Tanah C", type: "tanah", city: "Ubud", price: 300 });

  assert.deepEqual(await names("type=ruko,tanah&sort=price_desc"), ["Tanah C", "Ruko 50%"]);
  assert.deepEqual(await names("min_price=150&max_price=250"), ["Ruko 50%"]);
  assert.deepEqual(await names("search=mawar"), ["Ruko 50%"]);
  assert.deepEqual(await names("search=%25"), ["Ruko 50%"]);
  assert.deepEqual(await names("city=Ubud&sort=price_asc"), ["Villa A", "Tanah C"]);
  assert.deepEqual(await names(""), ["Tanah C", "Ruko 50%", "Villa A"]);
  assert.equal((await names("sort=constructor&min_price=abc&page=x")).length, 3);
  assert.deepEqual((await call("/cities", { guest: true })).body, ["Sanur", "Ubud"]);

  const { body } = await call("/properties?per_page=2&page=2", { guest: true });
  assert.deepEqual([body.total, body.last_page, body.from, body.to, body.data.length], [3, 2, 3, 3, 1]);
  assert.equal((await call("/properties?per_page=0", { guest: true })).body.per_page, 1);
  assert.equal((await call("/properties?per_page=99999", { guest: true })).body.per_page, 50);
});

test("harga tertinggi mengikuti filter", async () => {
  await create({ price: 5_000_000_000 });
  await create({ price: 25_000_000, status: "disewa", price_unit: "per_bulan" });
  await create({ price: 9_000_000_000, status: "terjual" });
  await create({ price: 9_000_000_000, is_published: "false" });
  const max = async (query: string) => (await call(`/properties-max-price?${query}`, { guest: true })).body.max;
  assert.equal(await max(""), 5_000_000_000);
  assert.equal(await max("status=disewa"), 25_000_000);
  assert.equal(await max("city=Tidak+Ada"), 0);
});

test("tambah properti dengan foto dan cover", async () => {
  const property = await create({
    is_featured: "true", is_published: "false", "images[]": [await upload(), await upload()], cover_new_index: 1, id: "palsu", slug: "palsu",
  });
  assert.equal(property.is_featured, true);
  assert.equal(property.is_published, false);
  assert.equal(property.slug, "villa-uji");
  assert.deepEqual(property.images.map((image: { is_cover: boolean }) => image.is_cover), [false, true]);

  const media = await fetch(URL_ROOT + property.cover_image);
  assert.equal(media.headers.get("content-type"), "image/png");
  assert.deepEqual(Buffer.from(await media.arrayBuffer()), PNG);
  assert.equal((await fetch(`${URL_ROOT}/media/..%2Fkane.sqlite`)).status, 404);
});

test("isian dan file yang salah ditolak tanpa sisa file", async () => {
  const files = readdirSync(uploads).length;
  const submit = (overrides: Record<string, unknown>) =>
    call("/admin/properties", { method: "POST", body: form(overrides) });

  assert.ok((await submit({ name: "" })).body.errors.name);
  assert.ok((await submit({ latitude: "-8.5" })).body.errors.longitude);
  assert.equal((await submit({ status: "ngawur" })).status, 422);
  for (const ref of ["../kane.sqlite", "https://example.com/a.jpg", "https://x.public.blob.vercel-storage.com/lain/a.jpg"]) {
    assert.equal((await submit({ "images[]": ref })).status, 422, ref);
  }
  for (const content of [Buffer.from("<script>"), Buffer.concat([PNG, Buffer.alloc(4 * 1024 * 1024)])]) {
    const body = new FormData();
    body.append("image", photo(content));
    assert.equal((await call("/admin/uploads", { method: "POST", body })).status, 422);
  }
  assert.equal(readdirSync(uploads).length, files);
  assert.equal((await call("/admin/stats")).body.total, 0);
});

test("edit bisa mengosongkan kolom opsional", async () => {
  const { id } = await create({ bedrooms: 3, latitude: -8.5, longitude: 115.2, owner_name: "Budi" });
  const { body } = await call(`/admin/properties/${id}`, {
    method: "POST", body: form({ bedrooms: "", latitude: "", longitude: "", owner_name: "" }),
  });
  assert.deepEqual([body.bedrooms, body.latitude, body.longitude, body.owner_name], [null, null, null, null]);
});

test("foto: urutkan, sisipkan, hapus, dan selalu ada satu cover", async () => {
  const other = await create({ name: "Lain", "images[]": await upload() });
  const { id, images } = await create({ "images[]": [await upload(), await upload(), await upload()] });
  const [a, b, c] = images;

  const { body } = await call(`/admin/properties/${id}`, {
    method: "POST",
    body: form({
      "images[]": await upload(),
      "deleted_images[]": [a.id, other.images[0].id],
      "image_order[]": [c.id, "new:0", b.id, other.images[0].id],
    }),
  });
  assert.equal(body.images.length, 3);
  assert.deepEqual([body.images[0].id, body.images[2].id], [c.id, b.id]);
  assert.deepEqual(body.images.map((image: { is_cover: boolean }) => image.is_cover), [true, false, false]);
  assert.equal(existsSync(join(uploads, a.image_url.split("/").pop())), false);
  assert.equal(existsSync(join(uploads, other.images[0].image_url.split("/").pop())), true);
});

test("slug tidak bentrok dengan tempat sampah", async () => {
  const first = await create({ name: "Villa Sama" });
  await call(`/admin/properties/${first.id}`, { method: "DELETE" });
  assert.equal((await create({ name: "Villa Sama" })).slug, "villa-sama-1");
});

test("ubah cepat hanya menyentuh kolom yang diizinkan", async () => {
  const { id } = await create();
  const patch = (json: unknown) => call(`/admin/properties/${id}`, { method: "PATCH", json });
  const { body } = await patch({ status: "terjual", is_featured: true, price: 1 });
  assert.deepEqual([body.status, body.is_featured, body.price], ["terjual", true, 1_500_000_000]);
  assert.equal((await patch({ status: "ngawur" })).status, 422);
});

test("tempat sampah, pulihkan, dan hapus permanen", async () => {
  const { id, images } = await create({ "images[]": await upload() });
  const url = `/admin/properties/${id}`;
  const file = join(uploads, images[0].image_url.split("/").pop());

  assert.equal((await call(`${url}/force`, { method: "DELETE" })).status, 404); // harus lewat tempat sampah dulu
  await call(url, { method: "DELETE" });
  assert.equal((await call("/admin/properties?trashed=1")).body.total, 1);
  assert.equal((await call(`${url}/restore`, { method: "POST" })).status, 200);
  assert.equal((await call("/admin/properties")).body.total, 1);
  assert.equal(existsSync(file), true);

  await call(url, { method: "DELETE" });
  assert.equal((await call(`${url}/force`, { method: "DELETE" })).status, 200);
  assert.equal(existsSync(file), false);
  assert.equal((await db.execute("SELECT count(*) AS n FROM property_images")).rows[0].n, 0);
});

test("statistik dashboard", async () => {
  await create();
  await create({ status: "terjual", is_published: "false", type: "ruko" });
  const trashed = await create();
  await call(`/admin/properties/${trashed.id}`, { method: "DELETE" });

  const { body } = await call("/admin/stats");
  assert.deepEqual([body.total, body.drafts, body.trashed, body.recent.length], [2, 1, 1, 2]);
  assert.deepEqual([body.by_status.terjual, body.by_type.ruko], [1, 1]);
});
