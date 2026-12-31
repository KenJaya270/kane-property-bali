"use client";

import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { fetchApi } from "@/utils/api";

const FIELDS = [
  { name: "current_password", label: "Kata Sandi Saat Ini", autoComplete: "current-password" },
  { name: "password", label: "Kata Sandi Baru (min. 8 karakter)", autoComplete: "new-password" },
  { name: "password_confirmation", label: "Ulangi Kata Sandi Baru", autoComplete: "new-password" },
] as const;

type Fields = Record<(typeof FIELDS)[number]["name"], string>;

export default function Account() {
  const { register, handleSubmit, reset } = useForm<Fields>();
  const mutation = useMutation({
    mutationFn: (data: Fields) =>
      fetchApi<{ message: string }>("/auth/password", { method: "PUT", body: JSON.stringify(data) }),
    onSuccess: ({ message }) => {
      toast.success(message);
      reset();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div className="max-w-md space-y-6">
      <h1 className="text-2xl font-bold font-serif tracking-wider uppercase">Ganti Kata Sandi</h1>
      <form
        onSubmit={handleSubmit((data) => mutation.mutate(data))}
        className="bg-white border border-[#C9A648]/20 p-6 rounded-sm shadow-sm space-y-5"
      >
        {FIELDS.map(({ name, label, autoComplete }) => (
          <label key={name} className="flex flex-col gap-1.5">
            <span className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">{label}</span>
            <input
              type="password"
              required
              minLength={name === "current_password" ? undefined : 8}
              autoComplete={autoComplete}
              {...register(name)}
              className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none"
            />
          </label>
        ))}
        <p className="text-[11px] text-[#1A1A1A]/50">Perangkat lain yang sedang login akan otomatis dikeluarkan.</p>
        <button
          type="submit"
          disabled={mutation.isPending}
          className="w-full bg-[#1A1A1A] hover:bg-[#C9A648] text-[#F2EEE3] hover:text-[#101010] py-3 rounded-sm text-xs font-bold tracking-widest uppercase transition-colors disabled:opacity-50 cursor-pointer"
        >
          {mutation.isPending ? "Menyimpan..." : "Simpan Kata Sandi"}
        </button>
      </form>
    </div>
  );
}
