"use client";

import React, { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Eye, Globe, GlobeLock, Loader2, Pencil, Plus, RotateCcw, Search, Star, Trash2 } from "lucide-react";
import ConfirmDialog from "@/components/admin/confirm-dialog";
import { AdminStats } from "@/components/admin/types";
import { buildQuery, fetchApi } from "@/utils/api";
import {
  AdminProperty, FALLBACK_IMAGE, formatPrice, Paginated, PROPERTY_STATUSES, PROPERTY_TYPES, PropertyStatus, STATUS_LABEL,
} from "@/utils/property";

type Tab = "all" | "published" | "draft" | "trash";
type QuickChange = Partial<Pick<AdminProperty, "status" | "is_featured" | "is_published">>;

const TAB_PARAMS: Record<Tab, Record<string, number>> = {
  all: {},
  published: { is_published: 1 },
  draft: { is_published: 0 },
  trash: { trashed: 1 },
};

const SELECT =
  "bg-white border border-[#C9A648]/30 rounded-sm px-3 py-2 text-xs focus:outline-none focus:border-[#C9A648] cursor-pointer w-full md:w-auto";

export default function PropertiesAdmin() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("all");
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({ search: "", type: "", city: "", status: "", sort: "latest", page: 1 });
  const [confirming, setConfirming] = useState<AdminProperty | null>(null);

  // Mengubah filter apa pun kembali ke halaman 1
  const update = (changes: Partial<typeof filters>) => setFilters((f) => ({ ...f, page: 1, ...changes }));

  useEffect(() => {
    const timer = setTimeout(
      () => setFilters((f) => (f.search === searchInput ? f : { ...f, search: searchInput, page: 1 })),
      300,
    );
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "properties", tab, filters],
    queryFn: () =>
      fetchApi<Paginated<AdminProperty>>(`/admin/properties${buildQuery({ ...filters, ...TAB_PARAMS[tab], per_page: 10 })}`),
    placeholderData: keepPreviousData,
  });
  const { data: stats } = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: () => fetchApi<AdminStats>("/admin/stats"),
  });

  const properties = data?.data ?? [];

  // Mundur bila baris terakhir di halaman ini baru saja dihapus
  const lastPage = data?.last_page ?? 1;
  if (data && data.current_page === filters.page && filters.page > lastPage) update({ page: lastPage });

  const action = useMutation({
    mutationFn: ({ path, method, body }: { path: string; method: string; body?: QuickChange; success: string }) =>
      fetchApi(`/admin/properties/${path}`, { method, body: body && JSON.stringify(body) }),
    onSuccess: (_, { success }) => toast.success(success),
    onError: (e) => toast.error(e.message),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      queryClient.invalidateQueries({ queryKey: ["properties"] });
    },
  });
  const quickChange = (p: AdminProperty, body: QuickChange, success: string) =>
    action.mutate({ path: p.id, method: "PATCH", body, success });

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "all", label: "Semua", count: stats?.total },
    { id: "published", label: "Tayang", count: stats && stats.total - stats.drafts },
    { id: "draft", label: "Draf", count: stats?.drafts },
    { id: "trash", label: "Tempat Sampah", count: stats?.trashed },
  ];

  const sortHeader = (label: string, asc: string, desc: string) => (
    <button
      onClick={() => update({ sort: filters.sort === asc ? desc : asc })}
      className="inline-flex items-center gap-1 uppercase font-bold tracking-wider hover:text-[#B8923E] cursor-pointer"
    >
      {label}
      {filters.sort === asc && <ArrowUp className="h-3 w-3" aria-label="menaik" />}
      {filters.sort === desc && <ArrowDown className="h-3 w-3" aria-label="menurun" />}
    </button>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold font-serif text-[#1A1A1A] tracking-wider uppercase">Kelola Listing Properti</h1>
        <Link
          href="/admin/properties/new"
          className="inline-flex items-center gap-2 bg-[#1A1A1A] hover:bg-[#C9A648] text-[#F2EEE3] hover:text-[#1A1A1A] border border-[#C9A648]/30 px-5 py-3 rounded-sm text-xs font-bold tracking-widest uppercase transition-all duration-300 self-start sm:self-auto shadow-md"
        >
          <Plus className="h-4.5 w-4.5" /> Properti Baru
        </Link>
      </div>

      <div className="flex gap-1 border-b border-[#C9A648]/30 overflow-x-auto">
        {tabs.map(({ id, label, count }) => (
          <button
            key={id}
            aria-pressed={tab === id}
            onClick={() => {
              setTab(id);
              update({});
            }}
            className={`px-3 py-2.5 text-xs font-bold whitespace-nowrap border-b-2 cursor-pointer ${
              tab === id ? "border-[#C9A648] text-[#1A1A1A]" : "border-transparent text-[#1A1A1A]/60 hover:text-[#1A1A1A]"
            }`}
          >
            {label} {count !== undefined && <span className="text-[#1A1A1A]/50 font-normal">{count}</span>}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#C9A648]/20 p-4 rounded-sm shadow-sm flex flex-col md:flex-row md:flex-wrap gap-3 md:items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#C9A648]" />
          <input
            type="search"
            aria-label="Cari properti"
            placeholder="Cari nama, alamat, atau area..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] rounded-sm py-2 pl-10 pr-3 text-xs focus:outline-none"
          />
        </div>
        <select aria-label="Lokasi" value={filters.city} onChange={(e) => update({ city: e.target.value })} className={SELECT}>
          <option value="">Semua Lokasi</option>
          {stats?.cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="Tipe" value={filters.type} onChange={(e) => update({ type: e.target.value })} className={`${SELECT} capitalize`}>
          <option value="">Semua Tipe</option>
          {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select aria-label="Status" value={filters.status} onChange={(e) => update({ status: e.target.value })} className={SELECT}>
          <option value="">Semua Status</option>
          {PROPERTY_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
      </div>

      <div className="bg-white border border-[#C9A648]/20 rounded-sm shadow-sm overflow-hidden">
        {isLoading ? (
          <Loader2 className="h-8 w-8 text-[#C9A648] animate-spin mx-auto my-20" />
        ) : error ? (
          <p role="alert" className="text-center py-20 text-sm text-red-800">{error.message}</p>
        ) : properties.length === 0 ? (
          <p className="text-center py-20 text-xs text-[#1A1A1A]/60">
            {tab === "trash" ? "Tempat sampah kosong." : "Tidak ada properti yang cocok."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-[#C9A648]/35 text-[#1A1A1A]/60 uppercase tracking-wider text-[10px] bg-[#F7F5EE]/40">
                  <th className="py-4 px-3">{sortHeader("Properti", "name_asc", "name_desc")}</th>
                  <th className="py-4 px-3">{sortHeader("Harga", "price_asc", "price_desc")}</th>
                  <th className="py-4 px-3 font-bold">Status</th>
                  <th className="hidden xl:table-cell py-4 px-3">{sortHeader("Dibuat", "oldest", "latest")}</th>
                  <th className="py-4 px-3 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {properties.map((p) => (
                  <tr key={p.id} className="border-b border-[#C9A648]/10 hover:bg-[#F7F5EE]/50">
                    <td className="py-3 px-3 min-w-[220px]">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.cover_image || FALLBACK_IMAGE}
                          alt=""
                          className={`w-14 h-11 shrink-0 object-cover rounded-sm border border-[#C9A648]/20 ${p.is_published ? "" : "opacity-50"}`}
                        />
                        <div>
                          <span className="font-serif text-sm font-bold leading-snug">{p.name}</span>
                          <span className="block text-[11px] text-[#1A1A1A]/60 mt-0.5">
                            <span className="capitalize">{p.type}</span> · {p.city}
                            {!p.is_published && <strong className="text-red-800"> · Draf</strong>}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-bold font-serif text-[#8F6F28] whitespace-nowrap">{formatPrice(p.price, p.price_unit)}</td>
                    <td className="py-3 px-3">
                      {tab === "trash" ? (
                        STATUS_LABEL[p.status]
                      ) : (
                        <select
                          aria-label={`Status ${p.name}`}
                          value={p.status}
                          disabled={action.isPending}
                          onChange={(e) => {
                            const status = e.target.value as PropertyStatus;
                            quickChange(p, { status }, `${p.name}: ${STATUS_LABEL[status]}`);
                          }}
                          className="bg-white border border-[#C9A648]/40 rounded-sm px-2 py-1.5 text-xs cursor-pointer disabled:opacity-50"
                        >
                          {PROPERTY_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                        </select>
                      )}
                    </td>
                    <td className="hidden xl:table-cell py-3 px-3 text-[#1A1A1A]/70 whitespace-nowrap">
                      {new Date(p.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-end gap-1">
                        {tab === "trash" ? (
                          <Action
                            label="Pulihkan"
                            disabled={action.isPending}
                            onClick={() => action.mutate({ path: `${p.id}/restore`, method: "POST", success: `${p.name} dipulihkan.` })}
                          >
                            <RotateCcw className="h-4 w-4" />
                          </Action>
                        ) : (
                          <>
                            <Action
                              label={p.is_featured ? "Hapus dari unggulan" : "Jadikan unggulan"}
                              disabled={action.isPending}
                              onClick={() =>
                                quickChange(p, { is_featured: !p.is_featured }, p.is_featured ? "Dihapus dari unggulan." : "Dijadikan unggulan.")
                              }
                            >
                              <Star className={`h-4 w-4 ${p.is_featured ? "fill-[#C9A648] text-[#B8923E]" : ""}`} />
                            </Action>
                            <Action
                              label={p.is_published ? "Tarik dari website" : "Tayangkan di website"}
                              disabled={action.isPending}
                              onClick={() =>
                                quickChange(p, { is_published: !p.is_published }, p.is_published ? "Disimpan sebagai draf." : "Properti tayang di website.")
                              }
                            >
                              {p.is_published ? <Globe className="h-4 w-4 text-green-700" /> : <GlobeLock className="h-4 w-4" />}
                            </Action>
                            {p.is_published && (
                              <Link href={`/properties/${p.slug}`} target="_blank" title="Lihat di website" aria-label={`Lihat ${p.name} di website`} className={ACTION}>
                                <Eye className="h-4 w-4" />
                              </Link>
                            )}
                            <Link href={`/admin/properties/${p.id}/edit`} title="Edit" aria-label={`Edit ${p.name}`} className={ACTION}>
                              <Pencil className="h-4 w-4" />
                            </Link>
                          </>
                        )}
                        <Action label={tab === "trash" ? "Hapus permanen" : "Hapus"} disabled={action.isPending} onClick={() => setConfirming(p)}>
                          <Trash2 className="h-4 w-4 text-red-700" />
                        </Action>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.total > 0 && (
          <div className="flex items-center justify-between gap-4 p-4 text-xs text-[#1A1A1A]/70">
            <span>{data.from ?? 0}–{data.to ?? 0} dari {data.total} properti</span>
            {data.last_page > 1 && (
              <div className="flex items-center gap-2">
                <button className={PAGER} disabled={filters.page <= 1} onClick={() => update({ page: filters.page - 1 })}>Sebelumnya</button>
                <span>{filters.page} / {data.last_page}</span>
                <button className={PAGER} disabled={filters.page >= data.last_page} onClick={() => update({ page: filters.page + 1 })}>Berikutnya</button>
              </div>
            )}
          </div>
        )}
      </div>

      {confirming && (
        <ConfirmDialog
          title={tab === "trash" ? "Hapus permanen?" : "Hapus properti?"}
          message={
            tab === "trash"
              ? `"${confirming.name}" beserta semua fotonya akan dihapus selamanya dan tidak bisa dipulihkan.`
              : `"${confirming.name}" akan hilang dari website dan masuk ke Tempat Sampah. Anda masih bisa memulihkannya.`
          }
          confirmLabel={tab === "trash" ? "Hapus Permanen" : "Hapus"}
          onConfirm={() =>
            action.mutate(
              tab === "trash"
                ? { path: `${confirming.id}/force`, method: "DELETE", success: "Properti dihapus permanen." }
                : { path: confirming.id, method: "DELETE", success: "Dipindahkan ke Tempat Sampah." },
            )
          }
          onClose={() => setConfirming(null)}
        />
      )}
    </div>
  );
}

const ACTION = "p-1.5 text-[#1A1A1A]/60 hover:text-[#1A1A1A] hover:bg-[#F2EEE3] rounded-sm transition-colors cursor-pointer disabled:opacity-40";
const PAGER = "border border-[#C9A648]/40 hover:border-[#C9A648] rounded-sm px-3 py-1.5 disabled:opacity-30 cursor-pointer disabled:cursor-default";

function Action({ label, ...props }: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" title={label} aria-label={label} className={ACTION} {...props} />;
}
