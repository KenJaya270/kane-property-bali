"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "@/utils/api";
import { formatPrice, PROPERTY_TYPES, STATUS_CLASS, STATUS_LABEL } from "@/utils/property";
import { AdminStats } from "@/components/admin/types";
import { Tag, ClipboardList, Key, Plus, Pencil, MapPin, Loader2, Users } from "lucide-react";
import Link from "next/link";

export default function Dashboard() {
  const { data: stats, error } = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: () => fetchApi<AdminStats>("/admin/stats"),
  });

  if (error) {
    return <p role="alert" className="py-20 text-center text-sm text-red-800">{error.message}</p>;
  }

  if (!stats) {
    return (
      <div className="h-full flex flex-col items-center justify-center py-20">
        <Loader2 className="h-8 w-8 text-[#C9A648] animate-spin" />
        <span className="text-xs font-bold tracking-widest text-[#1A1A1A]/70 uppercase mt-4">
          Memuat Ringkasan Statistik...
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-serif text-[#1A1A1A] tracking-wider uppercase">
            Ringkasan Dashboard
          </h1>
          <p className="text-xs text-[#1A1A1A]/60 uppercase tracking-widest mt-1">
            Status terkini listing properti Kane Property Bali
          </p>
        </div>
        <Link
          href="/admin/properties/new"
          className="inline-flex items-center gap-2 bg-[#1A1A1A] hover:bg-[#C9A648] text-[#F2EEE3] hover:text-[#1A1A1A] border border-[#C9A648]/30 px-5 py-3 rounded-sm text-xs font-bold tracking-widest uppercase transition-all duration-300 self-start sm:self-auto shadow-md"
        >
          <Plus className="h-4.5 w-4.5" /> Properti Baru
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {[
          { label: "Total Properti", value: stats.total, Icon: ClipboardList, note: `${stats.featured} unggulan` },
          { label: "Dijual", value: stats.by_status.dijual ?? 0, Icon: Tag, note: `${stats.by_status.terjual ?? 0} sudah terjual` },
          { label: "Disewakan", value: stats.by_status.disewa ?? 0, Icon: Key, note: `${stats.by_status.tersewa ?? 0} sudah tersewa` },
          { label: "Ada Peminat", value: stats.by_status.sudah_ada_peminat ?? 0, Icon: Users, note: `${stats.drafts} draf belum tayang` },
        ].map(({ label, value, Icon, note }) => (
          <div key={label} className="bg-white border border-[#C9A648]/20 p-5 sm:p-6 rounded-sm shadow-sm flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] text-[#1A1A1A]/60 uppercase tracking-widest font-bold">{label}</span>
              <p className="text-3xl font-bold font-serif text-[#1A1A1A] mt-1">{value}</p>
              <p className="text-[11px] text-[#1A1A1A]/50 mt-1">{note}</p>
            </div>
            <Icon className="h-5 w-5 text-[#C9A648] shrink-0" />
          </div>
        ))}
      </div>

      {/* Charts & Detail Info Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Listings */}
        <div className="bg-white border border-[#C9A648]/20 p-6 rounded-sm shadow-sm lg:col-span-2 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold font-serif text-[#1A1A1A] uppercase tracking-widest mb-6 border-b border-[#C9A648]/10 pb-2">
              Listing Properti Terbaru
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#C9A648]/20 text-[#1A1A1A]/40 uppercase tracking-wider text-[10px]">
                    <th className="py-3 font-bold">Nama Properti</th>
                    <th className="py-3 font-bold">Lokasi</th>
                    <th className="py-3 font-bold">Status</th>
                    <th className="py-3 font-bold">Harga</th>
                    <th className="py-3 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.recent.map((p) => (
                    <tr key={p.id} className="border-b border-[#C9A648]/10 hover:bg-[#F7F5EE]/50 transition-colors">
                      <td className="py-3.5 pr-3 font-bold text-[#1A1A1A]">
                        {p.name}
                        {!p.is_published && <span className="ml-2 text-[9px] uppercase text-[#1A1A1A]/50">Draf</span>}
                      </td>
                      <td className="py-3.5 pr-3 text-[#1A1A1A]/70">
                        <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-[#C9A648]" />{p.city}</span>
                      </td>
                      <td className="py-3.5 pr-3">
                        <span className={`text-[9px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-sm whitespace-nowrap ${STATUS_CLASS[p.status]}`}>
                          {STATUS_LABEL[p.status]}
                        </span>
                      </td>
                      <td className="py-3.5 pr-3 font-serif text-[#B8923E] font-bold">{formatPrice(p.price, p.price_unit)}</td>
                      <td className="py-3.5 text-right">
                        <Link
                          href={`/admin/properties/${p.id}/edit`}
                          className="inline-flex items-center gap-1 text-[#1A1A1A] hover:text-[#C9A648] font-bold uppercase text-[9px] tracking-wider transition-colors"
                        >
                          Edit <Pencil className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <Link
            href="/admin/properties"
            className="text-[10px] font-bold tracking-widest text-[#B8923E] hover:text-[#1A1A1A] uppercase mt-6 block text-center border-t border-[#C9A648]/10 pt-4 transition-colors"
          >
            Kelola Semua Properti &rarr;
          </Link>
        </div>

        {/* Tipe Properti Breakdown */}
        <div className="bg-white border border-[#C9A648]/20 p-6 rounded-sm shadow-sm">
          <h3 className="text-sm font-bold font-serif text-[#1A1A1A] uppercase tracking-widest mb-6 border-b border-[#C9A648]/10 pb-2">
            Kategori Properti
          </h3>

          <div className="space-y-4">
            {PROPERTY_TYPES.map((t) => {
              const count = stats.by_type[t] ?? 0;
              const percentage = stats.total > 0 ? (count / stats.total) * 100 : 0;

              return (
                <div key={t} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-bold uppercase tracking-wider">
                    <span className="text-[#1A1A1A]/70">{t}</span>
                    <span className="text-[#B8923E]">{count} Unit</span>
                  </div>
                  {/* Progress bar */}
                  <div className="w-full h-1.5 bg-[#F7F5EE] border border-[#C9A648]/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#C9A648] rounded-full transition-all duration-500"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
