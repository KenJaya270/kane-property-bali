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

  const row = getDb()
    .prepare(
      `SELECT users.id, users.name, users.email FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE token_hash = ? AND expires_at > ?`,
    )
    .get(hash, new Date().toISOString()) as unknown as User | undefined;
  return row ? { ...row } : null;
}

/** Wajib dipanggil di awal setiap route /api/admin. */
export async function requireAdmin(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Silakan login terlebih dahulu.");
  return user;
}

export async function login(request: NextRequest, email: string, password: string) {
  const db = getDb();
  const user = db.prepare("SELECT id, password FROM users WHERE email = ?").get(email.trim()) as
    | { id: number; password: string }
    | undefined;
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw invalid("email", "Email atau kata sandi salah.");
  }

  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(new Date(now).toISOString());
  db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(
    hashToken(token), user.id, new Date(now + MAX_AGE * 1000).toISOString(),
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
  if (hash) getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hash);
  (await cookies()).delete(COOKIE);
}

export async function changePassword(user: User, input: Record<string, unknown>) {
  const { current_password: current, password, password_confirmation: confirmation } = input;
  const db = getDb();
  const { password: hash } = db.prepare("SELECT password FROM users WHERE id = ?").get(user.id) as { password: string };

  if (typeof current !== "string" || !(await bcrypt.compare(current, hash))) {
    throw invalid("current_password", "Kata sandi saat ini salah.");
  }
  if (typeof password !== "string" || password.length < 8) {
    throw invalid("password", "Kata sandi baru minimal 8 karakter.");
  }
  if (bcrypt.truncates(password)) throw invalid("password", "Kata sandi baru terlalu panjang.");
  if (password !== confirmation) throw invalid("password", "Konfirmasi kata sandi tidak cocok.");
  if (password === current) throw invalid("password", "Kata sandi baru harus berbeda dari yang lama.");

  db.prepare("UPDATE users SET password = ? WHERE id = ?").run(await bcrypt.hash(password, 12), user.id);
  // Keluarkan semua perangkat lain
  db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?").run(user.id, (await currentTokenHash()) ?? "");
}
