import { randomUUID } from "node:crypto";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { del, put } from "@vercel/blob";
import { getDb, UPLOADS_DIR } from "@/lib/db";
import { invalid } from "@/lib/http";

const MAX_SIZE = 4 * 1024 * 1024; // Vercel menolak kiriman di atas 4,5 MB

const CONTENT_TYPE: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
};

const LOCAL_FILE = /^[\w-]+\.(jpg|png|gif|webp)$/;
const BLOB_URL = /^https:\/\/[\w-]+\.public\.blob\.vercel-storage\.com\/properti\/[\w-]+\.(jpg|png|gif|webp)$/;

/** Rujukan foto hasil saveUpload: nama file lokal, atau URL Vercel Blob. */
export const isUpload = (ref: string) => LOCAL_FILE.test(ref) || BLOB_URL.test(ref);

const usesBlob = () => !!(process.env.VERCEL || process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
const pathOf = (name: string) => join(/*turbopackIgnore: true*/ UPLOADS_DIR, name);

/** Jenis gambar dilihat dari isi file, bukan dari nama atau tipe yang dikirim browser. */
function extensionOf(bytes: Buffer): string | null {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpg";
  if (bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return "png";
  if (bytes.toString("latin1", 0, 4) === "GIF8") return "gif";
  if (bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}

/** Memeriksa lalu menyimpan satu foto. Mengembalikan rujukannya. */
export async function saveUpload(file: FormDataEntryValue | null): Promise<string> {
  if (!file || typeof file === "string") throw invalid("image", "Foto tidak valid.");
  if (file.size > MAX_SIZE) throw invalid("image", `${file.name}: ukuran melebihi 4 MB.`);
  const bytes = Buffer.from(await file.arrayBuffer());
  const extension = extensionOf(bytes);
  if (!extension) throw invalid("image", `${file.name}: harus berupa foto JPEG, PNG, WEBP, atau GIF.`);

  const name = `${randomUUID()}.${extension}`;

  if (usesBlob()) {
    const { url } = await put(`properti/${name}`, bytes, {
      access: "public",
      contentType: CONTENT_TYPE[extension],
      cacheControlMaxAge: 31536000, // nama file selalu unik
    });
    return url;
  }

  await getDb(); // memastikan folder uploads sudah ada
  await writeFile(pathOf(name), bytes);
  return name;
}

/** Foto contoh dari situs lain dilewati. */
export async function deleteUploads(refs: string[]) {
  // Data sudah tersimpan; file yang gagal dihapus tidak boleh menggagalkan permintaan
  const blobs = refs.filter((ref) => BLOB_URL.test(ref));
  if (blobs.length) await del(blobs).catch((error) => console.error(error));
  for (const name of refs.filter((ref) => LOCAL_FILE.test(ref))) {
    await rm(pathOf(name), { force: true }).catch((error) => console.error(error));
  }
}

export async function readUpload(name: string): Promise<{ bytes: Buffer<ArrayBuffer>; type: string } | null> {
  const extension = LOCAL_FILE.exec(name)?.[1];
  if (!extension) return null;
  try {
    return { bytes: await readFile(pathOf(name)), type: CONTENT_TYPE[extension] };
  } catch {
    return null;
  }
}
