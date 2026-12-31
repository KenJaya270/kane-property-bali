import { requireAdmin } from "@/lib/auth";
import { api } from "@/lib/http";
import { deleteForever } from "@/lib/properties";

export const DELETE = api(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  await deleteForever((await params).id);
  return { message: "Properti dihapus permanen." };
});
