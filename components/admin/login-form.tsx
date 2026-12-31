"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as zod from "zod";
import { fetchApi } from "@/utils/api";
import { toast } from "sonner";
import ToriiLogo from "@/components/torii-logo";
import { Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { useRouter } from "next/navigation";

const loginSchema = zod.object({
  email: zod.email("Format email tidak valid"),
  password: zod.string().min(1, "Password wajib diisi"),
});

type LoginFields = zod.infer<typeof loginSchema>;

export default function LoginForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFields>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: LoginFields) => {
    setLoading(true);
    try {
      await fetchApi("/auth/login", { method: "POST", body: JSON.stringify(data) });
      toast.success("Login berhasil! Selamat datang di Dashboard Admin.");
      router.replace("/admin/dashboard");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Email atau password salah.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-[#101010] p-4 relative"
      style={{
        backgroundImage:
          "radial-gradient(#C9A648 0.5px, transparent 0.5px), linear-gradient(#C9A648 0.1px, transparent 0.1px), linear-gradient(90deg, #C9A648 0.1px, #101010 0.1px)",
        backgroundSize: "30px 30px, 60px 60px, 60px 60px",
        backgroundPosition: "center",
      }}
    >
      {/* Background Zen Circles */}
      <div className="absolute top-10 left-10 w-96 h-96 border border-[#C9A648]/5 rounded-full pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-96 h-96 border border-[#C9A648]/5 rounded-full pointer-events-none" />

      {/* Login Card */}
      <div className="bg-[#1A1A1A] border border-[#C9A648]/30 max-w-md w-full p-8 rounded-sm shadow-2xl relative z-10">
        {/* Header Logo */}
        <div className="flex flex-col items-center mb-8 pb-6 border-b border-[#C9A648]/20">
          <ToriiLogo light />
          <h2 className="text-xs font-bold tracking-[0.3em] text-[#C9A648] uppercase mt-4 font-serif">
            PORTAL ADMINISTRATOR
          </h2>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Email field */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] tracking-widest text-[#C9A648] uppercase font-bold">
              Alamat Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#C9A648]/60" />
              <input
                type="email"
                placeholder="admin@kanepropertybali.com"
                {...register("email")}
                className="w-full bg-[#101010] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs text-[#F2EEE3] rounded-sm py-3 pl-10 pr-4 focus:outline-none transition-colors"
              />
            </div>
            {errors.email && (
              <span className="text-[10px] text-red-400 font-bold uppercase tracking-wider">
                {errors.email.message}
              </span>
            )}
          </div>

          {/* Password field */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] tracking-widest text-[#C9A648] uppercase font-bold">
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#C9A648]/60" />
              <input
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                {...register("password")}
                className="w-full bg-[#101010] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs text-[#F2EEE3] rounded-sm py-3 pl-10 pr-10 focus:outline-none transition-colors"
              />
              <button
                type="button"
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#C9A648]/60 hover:text-[#C9A648] transition-colors"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <span className="text-[10px] text-red-400 font-bold uppercase tracking-wider">
                {errors.password.message}
              </span>
            )}
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#C9A648] hover:bg-[#B8923E] text-[#101010] py-3.5 rounded-sm text-xs font-bold tracking-widest uppercase transition-colors duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-lg disabled:opacity-50"
          >
            {loading ? (
              <>
                Mengecek Kredensial <Loader2 className="h-4 w-4 animate-spin" />
              </>
            ) : (
              "Masuk ke Dashboard"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
