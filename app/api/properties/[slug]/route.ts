import { api, HttpError } from "@/lib/http";
import { findPublic } from "@/lib/properties";

export const GET = api(async (_request: Request, { params }: { params: Promise<{ slug: string }> }) => {
  const property = await findPublic((await params).slug);
  if (!property) throw new HttpError(404, "Properti tidak ditemukan.");
  return property;
});
