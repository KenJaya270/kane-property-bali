import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { api } from "@/lib/http";
import { listAdmin, saveProperty } from "@/lib/properties";

export const GET = api(async (request: NextRequest) => {
  await requireAdmin();
  return listAdmin(request.nextUrl.searchParams);
});

export const POST = api(async (request: Request) => {
  await requireAdmin();
  return Response.json(await saveProperty(await request.formData()), { status: 201 });
});
