"use client";

import React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { fetchApi } from "@/utils/api";
import { toast } from "sonner";
import ToriiLogo from "@/components/torii-logo";
import Link from "next/link";
import { Building2, Globe, LayoutDashboard, LogOut, Plus, UserRound, type LucideIcon } from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  Icon: LucideIcon;
  external?: boolean; // buka di tab baru
}

const NEW_PROPERTY = "/admin/properties/new"; // tombol tengah

const NAV: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/admin/properties", label: "Manajemen Properti", Icon: Building2 },
  { href: "/", label: "Lihat Website", Icon: Globe, external: true },
  { href: "/admin/account", label: "Akun & Kata Sandi", Icon: UserRound },
];

export default function AdminShell({ userName, children }: { userName: string; children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const pathname = usePathname();

  const isActive = (href: string) => href !== "/" && pathname !== NEW_PROPERTY && pathname.startsWith(href);

  const handleLogout = async () => {
    try {
      await fetchApi("/auth/logout", { method: "POST" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal keluar.");
      return;
    }
    queryClient.removeQueries({ queryKey: ["admin"] });
    toast.success("Berhasil keluar dari sistem.");
    router.replace("/login");
    router.refresh(); // buang halaman admin yang tersimpan di cache navigasi
  };

  return (
    <div className="min-h-screen bg-[#F2EEE3] text-[#1A1A1A] font-sans">
      <header className="h-20 bg-[#1A1A1A] border-b border-[#C9A648]/30 flex items-center justify-between px-6 sm:px-8">
        <ToriiLogo light />
        <div className="flex items-center gap-4">
          <span className="text-xs font-bold text-[#F2EEE3] uppercase tracking-wider">
            Halo, <span className="text-[#C9A648]">{userName.split(" ")[0]}</span>
          </span>
          <button
            type="button"
            onClick={handleLogout}
            title="Keluar"
            aria-label="Keluar"
            className="p-2 text-[#F2EEE3]/70 hover:text-red-400 transition-colors cursor-pointer"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* pb-36: baris terakhir tidak tertutup navbar melayang */}
      <main className="max-w-7xl mx-auto p-6 sm:p-8 pb-36 sm:pb-36">{children}</main>

      <nav
        aria-label="Navigasi admin"
        className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-[420px] h-[72px] px-3 grid grid-cols-5 items-center bg-[#262626] rounded-3xl shadow-[0_12px_28px_rgba(16,16,16,0.35)]"
      >
        {NAV.slice(0, 2).map((item) => <DockLink key={item.href} {...item} active={isActive(item.href)} />)}

        <Link
          href={NEW_PROPERTY}
          aria-label="Tambah properti"
          aria-current={pathname === NEW_PROPERTY ? "page" : undefined}
          className="group relative justify-self-center -translate-y-5 flex items-center justify-center h-[72px] w-[72px] rounded-3xl bg-[#C9A648] hover:bg-[#D8B75C] text-[#101010] shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1A1A]"
        >
          <Plus className="h-7 w-7" />
          <DockLabel>Tambah Properti</DockLabel>
        </Link>

        {NAV.slice(2).map((item) => <DockLink key={item.href} {...item} active={isActive(item.href)} />)}
      </nav>
    </div>
  );
}

function DockLink({ href, label, Icon, external, active }: NavItem & { active: boolean }) {
  return (
    <Link
      href={href}
      target={external ? "_blank" : undefined}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={`group relative h-full flex items-center justify-center rounded-2xl transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#C9A648] ${
        active ? "text-white" : "text-white/55 hover:text-white"
      }`}
    >
      {active && <span aria-hidden className="absolute top-0 h-1 w-12 rounded-b-full bg-white" />}
      <Icon className="h-6 w-6" />
      <DockLabel>{label}</DockLabel>
    </Link>
  );
}

/** Nama menu, muncul di atas ikon saat hover atau fokus keyboard. */
function DockLabel({ children }: { children: React.ReactNode }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute bottom-full mb-3 px-2.5 py-1 rounded-sm bg-[#101010] text-[#F2EEE3] text-[11px] font-semibold whitespace-nowrap opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
    >
      {children}
    </span>
  );
}
