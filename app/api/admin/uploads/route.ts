import { requireAdmin } from "@/lib/auth";
import { api } from "@/lib/http";
import { saveUpload } from "@/lib/uploads";

/** Satu foto per permintaan. Rujukannya dikirim bersama data properti saat disimpan. */
export const POST = api(async (request: Request) => {
  await requireAdmin();
  return { ref: await saveUpload((await request.formData()).get("image")) };
});
