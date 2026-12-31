import { requireAdmin } from "@/lib/auth";
import { api } from "@/lib/http";
import { adminStats } from "@/lib/properties";

export const GET = api(async () => {
  await requireAdmin();
  return adminStats();
});
