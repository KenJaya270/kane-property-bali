import { readUpload } from "@/lib/uploads";

/** Foto yang diunggah admin. Folder public/ tidak dipakai karena isinya dikunci saat build. */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const upload = await readUpload((await params).file);
  if (!upload) return new Response("Foto tidak ditemukan.", { status: 404 });

  return new Response(upload.bytes, {
    headers: {
      "Content-Type": upload.type,
      "Cache-Control": "public, max-age=31536000, immutable", // nama file selalu unik
      "X-Content-Type-Options": "nosniff",
    },
  });
}
