"use client";

import React, { useState } from "react";
import { formatRupiah } from "@/utils/property";
import { PRICE_STEP } from "@/store/useFilterStore";

type Price = number | "";

interface PriceRangeProps {
  min: Price;
  max: Price;
  limit: number; // harga tertinggi yang tersedia, kelipatan PRICE_STEP
  onChange: (min: Price, max: Price) => void;
}

/** Rentang harga dengan slider dan kolom isian; semua nilai kelipatan Rp 1.000.000. */
export default function PriceRange({ min, max, limit, onChange }: PriceRangeProps) {
  const low = Math.min(min || 0, limit);
  const high = Math.min(max || limit, limit);
  const percent = (value: number) => (limit ? (value / limit) * 100 : 0);

  // Ujung slider berarti "tanpa batas", bukan angka tertentu
  const setLow = (value: number) => onChange(value <= 0 ? "" : Math.min(value, high), max);
  const setHigh = (value: number) => onChange(min, value >= limit ? "" : Math.max(value, low, PRICE_STEP));

  const label =
    min && max ? `${formatRupiah(min)} – ${formatRupiah(max)}`
    : min ? `Mulai ${formatRupiah(min)}`
    : max ? `Sampai ${formatRupiah(max)}`
    : "Semua harga";

  return (
    <fieldset className="min-w-0">
      <legend className="text-[11px] tracking-widest text-[#C9A648] uppercase font-bold">Rentang Harga</legend>
      <p className="text-sm font-semibold text-[#F2EEE3] mt-2 tabular-nums" aria-live="polite">{label}</p>

      <div className="relative h-6 mt-3">
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1 rounded-full bg-[#F2EEE3]/15" />
        <div
          className="absolute top-1/2 -translate-y-1/2 h-1 rounded-full bg-[#C9A648]"
          style={{ left: `${percent(low)}%`, right: `${100 - percent(high)}%` }}
        />
        <input
          type="range"
          aria-label="Harga minimum"
          aria-valuetext={formatRupiah(low)}
          min={0}
          max={limit}
          step={PRICE_STEP}
          value={low}
          disabled={!limit}
          onChange={(e) => setLow(Number(e.target.value))}
          // Saat kedua tombol bertumpuk di ujung kanan, tombol minimum harus tetap bisa ditarik
          className={`range-thumb ${low > limit / 2 ? "z-10" : ""}`}
        />
        <input
          type="range"
          aria-label="Harga maksimum"
          aria-valuetext={formatRupiah(high)}
          min={0}
          max={limit}
          step={PRICE_STEP}
          value={high}
          disabled={!limit}
          onChange={(e) => setHigh(Number(e.target.value))}
          className="range-thumb"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 mt-4">
        <MillionInput label="Minimum" value={min} onCommit={(value) => onChange(value, value && max && value > max ? "" : max)} />
        <MillionInput label="Maksimum" value={max} onCommit={(value) => onChange(value && min && value < min ? "" : min, value)} />
      </div>
    </fieldset>
  );
}

/** Diisi dalam satuan juta: 25 berarti Rp 25.000.000. Berlaku saat Enter atau pindah kolom. */
function MillionInput({ label, value, onCommit }: { label: string; value: Price; onCommit: (value: Price) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? (value ? (value / PRICE_STEP).toLocaleString("id-ID") : "");

  const commit = () => {
    if (draft === null) return;
    const typed = Number(draft.replace(/\D/g, ""));
    // Harga yang terlanjur ditulis lengkap (mis. 25000000) tetap dipahami
    const millions = typed >= PRICE_STEP ? Math.round(typed / PRICE_STEP) : typed;
    onCommit(millions ? millions * PRICE_STEP : "");
    setDraft(null);
  };

  const stepBy = (direction: number) => {
    const next = (value || 0) + direction * PRICE_STEP;
    setDraft(null);
    onCommit(next > 0 ? next : "");
  };

  return (
    <label className="block min-w-0">
      <span className="block text-[11px] text-[#F2EEE3]/60 mb-1">{label}</span>
      <span className="flex items-center gap-1.5 bg-[#101010] border border-[#C9A648]/30 focus-within:border-[#C9A648] rounded-sm px-3 h-11 text-xs">
        <span className="text-[#F2EEE3]/50">Rp</span>
        <input
          type="text"
          inputMode="numeric"
          placeholder={label === "Minimum" ? "0" : "Bebas"}
          value={text}
          onChange={(e) => setDraft(e.target.value.replace(/[^\d.]/g, ""))}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              stepBy(e.key === "ArrowUp" ? 1 : -1);
            }
          }}
          className="flex-1 min-w-0 w-full bg-transparent text-white tabular-nums focus:outline-none placeholder:text-[#F2EEE3]/35"
        />
        <span className="text-[#C9A648]">juta</span>
      </span>
    </label>
  );
}
