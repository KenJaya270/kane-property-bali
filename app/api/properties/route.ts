import type { NextRequest } from "next/server";
import { api } from "@/lib/http";
import { listPublic } from "@/lib/properties";

export const GET = api((request: NextRequest) => listPublic(request.nextUrl.searchParams));
