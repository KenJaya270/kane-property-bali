import { getDb } from "@/lib/db";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

/** Kesalahan isian: `errors` berbentuk { kolom: [pesan] }. */
export function invalid(field: string, message: string) {
  return new HttpError(422, message, { [field]: [message] });
}

/** Membungkus route handler: hasilnya dikirim sebagai JSON, HttpError menjadi respons error. */
export function api<Args extends unknown[]>(handler: (...args: Args) => unknown) {
  return async (...args: Args): Promise<Response> => {
    try {
      const result = await handler(...args);
      return result instanceof Response ? result : Response.json(result);
    } catch (error) {
      if (error instanceof HttpError) {
        return Response.json({ message: error.message, errors: error.errors }, { status: error.status });
      }
      console.error(error);
      return Response.json({ message: "Terjadi kesalahan pada server." }, { status: 500 });
    }
  };
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Format data tidak valid.");
  return body;
}

/** Membatasi percobaan per alamat IP per menit. Dihitung di database karena Vercel menjalankan banyak server. */
export async function rateLimit(request: Request, action: string, max = 10) {
  // Alamat terakhir diisi oleh Vercel atau proxy terdekat. Tanpa proxy, nilai ini bisa dipalsukan pengirim
  const ip = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "";
  const now = Date.now();
  const [, { rows }] = await (await getDb()).batch(
    [
      { sql: "DELETE FROM rate_limits WHERE reset_at <= ?", args: [now] },
      {
        sql: `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
              ON CONFLICT (key) DO UPDATE SET count = count + 1 RETURNING count`,
        args: [`${action}:${ip}`, now + 60_000],
      },
    ],
    "write",
  );
  if (Number(rows[0].count) > max) throw new HttpError(429, "Terlalu banyak percobaan. Coba lagi dalam satu menit.");
}
