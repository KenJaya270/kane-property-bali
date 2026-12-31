import { fetchApi } from "@/utils/api";

const KEEP_BELOW = 1024 * 1024; // foto di bawah 1 MB dikirim apa adanya
const MAX_SIDE = 2400;

/** Memperkecil foto besar di browser, supaya cepat dibuka pengunjung dan lolos batas kiriman server. */
async function shrink(file: File): Promise<Blob> {
  if (file.size <= KEEP_BELOW || file.type === "image/gif") return file; // GIF bisa berupa animasi

  const image = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name}: foto tidak bisa dibaca.`);
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);

  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; // JPEG tidak mendukung latar transparan
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  return blob && blob.size < file.size ? blob : file;
}

/** Mengunggah satu foto dan mengembalikan rujukannya untuk disimpan bersama properti. */
export async function uploadPhoto(file: File): Promise<string> {
  const body = new FormData();
  body.append("image", await shrink(file), file.name);
  return (await fetchApi<{ ref: string }>("/admin/uploads", { method: "POST", body })).ref;
}
