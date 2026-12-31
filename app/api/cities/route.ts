import { api } from "@/lib/http";
import { publicCities } from "@/lib/properties";

export const dynamic = "force-dynamic"; // selalu baca data terbaru, bukan hasil saat build

export const GET = api(() => publicCities());
