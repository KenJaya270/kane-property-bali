export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public errors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

/** Menyusun query string yang ter-encode dan melewati nilai kosong. */
export function buildQuery(params: Record<string, string | number | boolean | undefined | null>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : "";
}

/** Memanggil /api dari browser. Sesi login ikut terkirim lewat cookie. */
export async function fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  // Untuk FormData, browser mengisi Content-Type beserta boundary-nya sendiri
  if (options.body && !(options.body instanceof FormData)) headers.set("Content-Type", "application/json");

  let response: Response;
  try {
    response = await fetch(`/api${endpoint}`, { ...options, headers });
  } catch {
    throw new ApiError("Server tidak dapat dihubungi. Periksa koneksi Anda lalu coba lagi.", 0);
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    if (response.status === 401) {
      window.location.assign("/login");
      throw new ApiError("Sesi Anda berakhir. Silakan login kembali.", 401);
    }
    const firstError = body.errors && (Object.values(body.errors)[0] as string[])?.[0];
    throw new ApiError(firstError || body.message || "Terjadi kesalahan API.", response.status, body.errors);
  }

  return response.json();
}
