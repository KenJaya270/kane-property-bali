import { redirect } from "next/navigation";
import LoginForm from "@/components/admin/login-form";
import { currentUser } from "@/lib/auth";

export default async function LoginPage() {
  if (await currentUser()) redirect("/admin/dashboard");
  return <LoginForm />;
}
