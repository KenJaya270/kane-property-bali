import { requireAdmin } from "@/lib/auth";
import { api } from "@/lib/http";
import { restoreProperty } from "@/lib/properties";

export const POST = api(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  return restoreProperty((await params).id);
});
