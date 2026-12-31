import { randomUUID } from "node:crypto";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { getDb, UPLOADS_DIR } from "@/lib/db";
import { invalid } from "@/lib/http";

const MAX_FILES = 20;
const MAX_SIZE = 5 * 1024 * 1024;

const CONTENT_TYPE: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
};

/** Jenis gambar dilihat dari isi file, bukan dari nama atau tipe yang dikirim browser. */
function extensionOf(bytes: Buffer): string | null {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpg";
  if (bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return "png";
  if (bytes.toString("latin1", 0, 4) === "GIF8") return "gif";
  if (bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}

const pathOf = (name: string) => join(/*turbopackIgnore: true*/ UPLOADS_DIR, name);

/** Memeriksa semua foto dulu, baru menyimpannya. Mengembalikan nama filenya. */
export async function saveUploads(entries: FormDataEntryValue[]): Promise<string[]> {
  if (entries.length > MAX_FILES) throw invalid("images", `Maksimal ${MAX_FILES} foto sekali simpan.`);

  const uploads: { name: string; bytes: Buffer }[] = [];
  for (const file of entries) {
    if (typeof file === "string") throw invalid("images", "Foto tidak valid.");
    if (file.size > MAX_SIZE) throw invalid("images", `${file.name}: ukuran melebihi 5 MB.`);
    const bytes = Buffer.from(await file.arrayBuffer());
    const extension = extensionOf(bytes);
    if (!extension) throw invalid("images", `${file.name}: harus berupa foto JPEG, PNG, WEBP, atau GIF.`);
    uploads.push({ name: `${randomUUID()}.${extension}`, bytes });
  }

  getDb(); // memastikan folder uploads sudah ada
  const names = uploads.map(({ name }) => name);
  try {
    for (const { name, bytes } of uploads) await writeFile(pathOf(name), bytes);
  } catch (error) {
    await deleteUploads(names);
    throw error;
  }
  return names;
}

export async function deleteUploads(names: string[]) {
  for (const name of names) {
    // Data sudah tersimpan; file yang gagal dihapus tidak boleh menggagalkan permintaan
    await rm(pathOf(name), { force: true }).catch((error) => console.error(error));
  }
}

export async function readUpload(name: string): Promise<{ bytes: Buffer<ArrayBuffer>; type: string } | null> {
  const extension = /^[\w-]+\.(jpg|png|gif|webp)$/.exec(name)?.[1];
  if (!extension) return null;
  try {
    return { bytes: await readFile(pathOf(name)), type: CONTENT_TYPE[extension] };
  } catch {
    return null;
  }
}
