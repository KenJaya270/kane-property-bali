import type { NextRequest } from "next/server";
import { login } from "@/lib/auth";
import { api, rateLimit, readJson } from "@/lib/http";

export const POST = api(async (request: NextRequest) => {
  await rateLimit(request, "login");
  const { email, password } = await readJson(request);
  await login(request, String(email ?? ""), String(password ?? ""));
  return { message: "Berhasil login." };
});
