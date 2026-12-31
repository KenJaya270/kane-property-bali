// Membuat akun admin, atau mengganti kata sandinya bila email sudah terdaftar: npm run admin
import { createInterface } from "node:readline/promises";
import bcrypt from "bcryptjs";
import { getDb } from "../lib/db.ts";

const prompt = createInterface({ input: process.stdin, output: process.stdout });
const email = (await prompt.question("Email admin: ")).trim();
const db = await getDb();
const [user] = (await db.execute({ sql: "SELECT id FROM users WHERE email = ?", args: [email] })).rows;
const name = user ? "" : (await prompt.question("Nama: ")).trim();
const password = await prompt.question("Kata sandi baru (min. 8 karakter): ");
prompt.close();

if (!email.includes("@") || password.length < 8 || bcrypt.truncates(password) || (!user && !name)) {
  console.error("Batal: email, nama, atau kata sandi belum sesuai.");
  process.exit(1);
}

const hash = await bcrypt.hash(password, 12);
if (user) {
  await db.batch(
    [
      { sql: "UPDATE users SET password = ? WHERE id = ?", args: [hash, user.id] },
      { sql: "DELETE FROM sessions WHERE user_id = ?", args: [user.id] },
    ],
    "write",
  );
} else {
  await db.execute({ sql: "INSERT INTO users (name, email, password) VALUES (?, ?, ?)", args: [name, email, hash] });
}
console.log(user ? "Kata sandi diganti." : "Akun admin dibuat.");
