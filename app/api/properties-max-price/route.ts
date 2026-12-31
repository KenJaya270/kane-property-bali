import type { NextRequest } from "next/server";
import { api } from "@/lib/http";
import { publicMaxPrice } from "@/lib/properties";

export const GET = api(async (request: NextRequest) => ({
  max: await publicMaxPrice(request.nextUrl.searchParams),
}));
