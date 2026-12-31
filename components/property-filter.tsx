"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, MapPin, ArrowUpDown, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import PriceRange from "@/components/price-range";
import { PRICE_STEP, useFilterStore } from "@/store/useFilterStore";
import { buildQuery, fetchApi } from "@/utils/api";
import { formatRupiah, PROPERTY_TYPES, PropertyStatus, STATUS_LABEL } from "@/utils/property";

const STATUS_OPTIONS = ["", "dijual", "disewa", "sudah_ada_peminat"] as const;

export default function PropertyFilter({ total, isFetching }: { total?: number; isFetching: boolean }) {
  const { search, type, status, city, min_price, max_price, sort, setFilter, setFilters, resetFilters } = useFilterStore();
  const [expanded, setExpanded] = useState(false); // hanya berpengaruh di mobile

  const { data: cities = [] } = useQuery({
    queryKey: ["properties", "cities"],
    queryFn: () => fetchApi<string[]>("/cities"),
  });

  // Batas slider mengikuti filter lain: sewa jutaan dan jual miliaran tidak memakai skala yang sama
  const scope = { status, type: type.join(","), city };
  const { data: highest = 0 } = useQuery({
    queryKey: ["properties", "max-price", scope],
    queryFn: () => fetchApi<{ max: number }>(`/properties-max-price${buildQuery(scope)}`).then(({ max }) => max),
    placeholderData: (previous) => previous,
  });
  const limit = Math.ceil(highest / PRICE_STEP) * PRICE_STEP;

  const toggleType = (selected: string) =>
    setFilter("type", type.includes(selected) ? type.filter((t) => t !== selected) : [...type, selected]);

  const active = [
    search && { label: `“${search}”`, clear: () => setFilter("search", "") },
    city && { label: city, clear: () => setFilter("city", "") },
    status && { label: STATUS_LABEL[status as PropertyStatus] ?? status, clear: () => setFilter("status", "") },
    ...type.map((t) => ({ label: t, clear: () => toggleType(t) })),
    min_price && { label: `Min ${formatRupiah(min_price)}`, clear: () => setFilter("min_price", "") },
    max_price && { label: `Maks ${formatRupiah(max_price)}`, clear: () => setFilter("max_price", "") },
  ].filter((item) => !!item);

  return (
    <section
      aria-label="Filter properti"
      className="bg-[#1A1A1A] text-[#F2EEE3] border border-[#C9A648]/40 mb-12 rounded-md shadow-xl"
    >
      <div className="p-5 sm:p-8">
        <div className="grid grid-cols-2 lg:grid-cols-[1fr_200px_200px] gap-3">
          <div className="relative col-span-2 lg:col-span-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#C9A648]" />
            <input
              type="text"
              aria-label="Cari properti"
              placeholder="Cari nama, alamat, atau area..."
              value={search}
              onChange={(e) => setFilter("search", e.target.value)}
              className="w-full h-12 bg-[#101010] border border-[#C9A648]/30 rounded-sm pl-11 pr-11 text-sm text-white placeholder:text-[#F2EEE3]/45 focus:outline-none focus:border-[#C9A648]"
            />
            {search && (
              <button
                type="button"
                aria-label="Kosongkan pencarian"
                onClick={() => setFilter("search", "")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[#F2EEE3]/60 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <Select label="Lokasi" Icon={MapPin} value={city} onChange={(value) => setFilter("city", value)}>
            <option value="">Semua Area</option>
            {[...new Set([...cities, city].filter(Boolean))].map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>

          <Select label="Urutkan" Icon={ArrowUpDown} value={sort} onChange={(value) => setFilter("sort", value)}>
            <option value="latest">Terbaru</option>
            <option value="price_asc">Harga Terendah</option>
            <option value="price_desc">Harga Tertinggi</option>
          </Select>
        </div>

        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="filter-lanjutan"
          onClick={() => setExpanded(!expanded)}
          className="lg:hidden mt-3 w-full h-11 flex items-center justify-center gap-2 border border-[#C9A648]/30 rounded-sm text-xs font-bold text-[#C9A648] cursor-pointer"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Status, Tipe & Harga
          <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
        </button>

        <div
          id="filter-lanjutan"
          className={`${expanded ? "grid" : "hidden"} lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] gap-8 lg:gap-12 mt-6 pt-6 border-t border-[#C9A648]/15`}
        >
          <div className="space-y-6">
            <ChipGroup label="Status Properti">
              {STATUS_OPTIONS.map((value) => (
                <Chip key={value} selected={status === value} onClick={() => setFilter("status", value)}>
                  {value ? STATUS_LABEL[value] : "Semua"}
                </Chip>
              ))}
            </ChipGroup>
            <ChipGroup label="Tipe Properti (bisa lebih dari satu)">
              {PROPERTY_TYPES.map((t) => (
                <Chip key={t} selected={type.includes(t)} onClick={() => toggleType(t)}>{t}</Chip>
              ))}
            </ChipGroup>
          </div>

          <PriceRange
            min={min_price}
            max={max_price}
            limit={limit}
            onChange={(min, max) => setFilters({ min_price: min, max_price: max })}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-5 sm:px-8 py-3.5 bg-[#101010] border-t border-[#C9A648]/15 rounded-b-md">
        <span aria-live="polite" className={`text-xs mr-2 transition-opacity ${isFetching ? "opacity-50" : ""}`}>
          <strong className="text-[#C9A648]">{total ?? "–"}</strong> properti ditemukan
        </span>
        {active.map(({ label, clear }) => (
          <button
            key={label}
            type="button"
            onClick={clear}
            aria-label={`Hapus filter ${label}`}
            className="inline-flex items-center gap-1.5 max-w-full pl-3 pr-2 py-1 rounded-full bg-[#C9A648]/15 hover:bg-[#C9A648]/30 text-xs text-[#F2EEE3] capitalize cursor-pointer transition-colors"
          >
            <span className="truncate">{label}</span>
            <X className="h-3 w-3 shrink-0" />
          </button>
        ))}
        {active.length > 0 && (
          <button
            type="button"
            onClick={resetFilters}
            className="ml-auto inline-flex items-center gap-1.5 py-1 text-xs font-bold text-[#C9A648] hover:text-white cursor-pointer transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        )}
      </div>
    </section>
  );
}

interface SelectProps {
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}

function Select({ label, Icon, value, onChange, children }: SelectProps) {
  return (
    <div className="relative min-w-0">
      <Icon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#C9A648]" />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none w-full h-12 bg-[#101010] border border-[#C9A648]/30 rounded-sm pl-10 pr-8 text-sm text-[#F2EEE3] truncate focus:outline-none focus:border-[#C9A648] cursor-pointer"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#F2EEE3]/50" />
    </div>
  );
}

function ChipGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="text-[11px] tracking-widest text-[#C9A648] uppercase font-bold mb-3">{label}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`h-10 px-4 text-xs font-semibold capitalize rounded-sm border transition-colors cursor-pointer ${
        selected
          ? "bg-[#C9A648] text-[#101010] border-[#C9A648]"
          : "bg-[#101010] text-[#F2EEE3]/85 border-[#C9A648]/25 hover:border-[#C9A648]"
      }`}
    >
      {children}
    </button>
  );
}
