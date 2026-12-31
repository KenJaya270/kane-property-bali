import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { HttpError, invalid } from "@/lib/http";

const COOKIE = "kane_session";
const MAX_AGE = 60 * 60 * 24; // 24 jam

export interface User {
  id: number;
  name: string;
  email: string;
}

// Yang disimpan di database hanya hash-nya, jadi isi database tidak bisa dipakai untuk login
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

async function currentTokenHash() {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? hashToken(token) : null;
}

export async function currentUser(): Promise<User | null> {
  const hash = await currentTokenHash();
  if (!hash) return null;

  const { rows } = await (await getDb()).execute({
    sql: `SELECT users.id, users.name, users.email FROM sessions
          JOIN users ON users.id = sessions.user_id
          WHERE token_hash = ? AND expires_at > ?`,
    args: [hash, new Date().toISOString()],
  });
  return rows.length ? { id: Number(rows[0].id), name: String(rows[0].name), email: String(rows[0].email) } : null;
}

/** Wajib dipanggil di awal setiap route /api/admin. */
export async function requireAdmin(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Silakan login terlebih dahulu.");
  return user;
}

export async function login(request: NextRequest, email: string, password: string) {
  const db = await getDb();
  const { rows } = await db.execute({ sql: "SELECT id, password FROM users WHERE email = ?", args: [email.trim()] });
  if (!rows.length || !(await bcrypt.compare(password, String(rows[0].password)))) {
    throw invalid("email", "Email atau kata sandi salah.");
  }

  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  await db.batch(
    [
      { sql: "DELETE FROM sessions WHERE expires_at <= ?", args: [new Date(now).toISOString()] },
      {
        sql: "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
        args: [hashToken(token), rows[0].id, new Date(now + MAX_AGE * 1000).toISOString()],
      },
    ],
    "write",
  );

  const protocol = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, // tidak bisa dibaca JavaScript di halaman
    sameSite: "lax",
    secure: protocol.startsWith("https"),
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function logout() {
  const hash = await currentTokenHash();
  if (hash) await (await getDb()).execute({ sql: "DELETE FROM sessions WHERE token_hash = ?", args: [hash] });
  (await cookies()).delete(COOKIE);
}

export async function changePassword(user: User, input: Record<string, unknown>) {
  const { current_password: current, password, password_confirmation: confirmation } = input;
  const db = await getDb();
  const { rows } = await db.execute({ sql: "SELECT password FROM users WHERE id = ?", args: [user.id] });

  if (typeof current !== "string" || !(await bcrypt.compare(current, String(rows[0].password)))) {
    throw invalid("current_password", "Kata sandi saat ini salah.");
  }
  if (typeof password !== "string" || password.length < 8) {
    throw invalid("password", "Kata sandi baru minimal 8 karakter.");
  }
  if (bcrypt.truncates(password)) throw invalid("password", "Kata sandi baru terlalu panjang.");
  if (password !== confirmation) throw invalid("password", "Konfirmasi kata sandi tidak cocok.");
  if (password === current) throw invalid("password", "Kata sandi baru harus berbeda dari yang lama.");

  const hash = await bcrypt.hash(password, 12);
  await db.batch(
    [
      { sql: "UPDATE users SET password = ? WHERE id = ?", args: [hash, user.id] },
      // Keluarkan semua perangkat lain
      { sql: "DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?", args: [user.id, (await currentTokenHash()) ?? ""] },
    ],
    "write",
  );
}
