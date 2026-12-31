import { requireAdmin } from "@/lib/auth";
import { api, readJson } from "@/lib/http";
import { findAdmin, quickUpdate, saveProperty, trashProperty } from "@/lib/properties";

type Context = { params: Promise<{ id: string }> };

export const GET = api(async (_request: Request, { params }: Context) => {
  await requireAdmin();
  return findAdmin((await params).id);
});

export const POST = api(async (request: Request, { params }: Context) => {
  await requireAdmin();
  return saveProperty(await request.formData(), (await params).id);
});

export const PATCH = api(async (request: Request, { params }: Context) => {
  await requireAdmin();
  return quickUpdate((await params).id, await readJson(request));
});

export const DELETE = api(async (_request: Request, { params }: Context) => {
  await requireAdmin();
  await trashProperty((await params).id);
  return { message: "Properti dipindahkan ke tempat sampah." };
});
