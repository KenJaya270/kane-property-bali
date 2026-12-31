import { create } from "zustand";

/** Filter harga selalu kelipatan Rp 1.000.000. */
export const PRICE_STEP = 1_000_000;

export interface Filters {
  search: string;
  type: string[];
  status: string;
  city: string;
  min_price: number | "";
  max_price: number | "";
  sort: string;
  page: number;
}

interface FilterState extends Filters {
  setFilter: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  setFilters: (filters: Partial<Omit<Filters, "page">>) => void;
  replaceFilters: (filters: Filters) => void;
  resetFilters: () => void;
}

const initialFilters: Filters = {
  search: "",
  type: [],
  status: "",
  city: "",
  min_price: "",
  max_price: "",
  sort: "latest",
  page: 1,
};

export const useFilterStore = create<FilterState>((set) => ({
  ...initialFilters,
  setFilter: (key, value) => set({ page: 1, [key]: value }),
  setFilters: (filters) => set({ page: 1, ...filters }),
  replaceFilters: (filters) => set(filters),
  resetFilters: () => set(initialFilters),
}));

export function parseFilters(params: URLSearchParams): Filters {
  const price = (key: string) => {
    const value = Math.round(Number(params.get(key)) / PRICE_STEP) * PRICE_STEP;
    return value > 0 ? value : "";
  };

  return {
    search: params.get("search") ?? "",
    type: params.get("type")?.split(",").filter(Boolean) ?? [],
    status: params.get("status") ?? "",
    city: params.get("city") ?? "",
    min_price: price("min_price"),
    max_price: price("max_price"),
    sort: params.get("sort") ?? "latest",
    page: Math.floor(Number(params.get("page"))) || 1,
  };
}

/** Hanya nilai yang berbeda dari bawaan yang masuk ke URL. */
export function serializeFilters(filters: Filters) {
  const query = new URLSearchParams();
  if (filters.search) query.set("search", filters.search);
  if (filters.type.length) query.set("type", filters.type.join(","));
  if (filters.status) query.set("status", filters.status);
  if (filters.city) query.set("city", filters.city);
  if (filters.min_price) query.set("min_price", String(filters.min_price));
  if (filters.max_price) query.set("max_price", String(filters.max_price));
  if (filters.sort !== "latest") query.set("sort", filters.sort);
  if (filters.page > 1) query.set("page", String(filters.page));
  return query.toString();
}
