import { changePassword, requireAdmin } from "@/lib/auth";
import { api, rateLimit, readJson } from "@/lib/http";

export const PUT = api(async (request: Request) => {
  const user = await requireAdmin();
  await rateLimit(request, "password");
  await changePassword(user, await readJson(request));
  return { message: "Kata sandi berhasil diubah." };
});
