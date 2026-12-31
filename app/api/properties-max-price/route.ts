import type { NextRequest } from "next/server";
import { api } from "@/lib/http";
import { publicMaxPrice } from "@/lib/properties";

export const GET = api((request: NextRequest) => ({ max: publicMaxPrice(request.nextUrl.searchParams) }));
