export const PROPERTY_TYPES = ["villa", "rumah", "apartemen", "hotel", "ruko", "tanah", "lainnya"] as const;
export const PROPERTY_STATUSES = ["dijual", "disewa", "sudah_ada_peminat", "terjual", "tersewa"] as const;

export type PropertyType = (typeof PROPERTY_TYPES)[number];
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];
export type PriceUnit = "total" | "per_bulan" | "per_tahun";

export const STATUS_LABEL: Record<PropertyStatus, string> = {
  dijual: "Dijual",
  disewa: "Disewakan",
  sudah_ada_peminat: "Ada Peminat",
  terjual: "Terjual",
  tersewa: "Tersewa",
};

export const STATUS_CLASS: Record<PropertyStatus, string> = {
  dijual: "bg-[#B8923E] text-white",
  disewa: "bg-[#1A1A1A] text-[#F2EEE3] border border-[#C9A648]/40",
  sudah_ada_peminat: "bg-red-900 text-white",
  terjual: "bg-neutral-500 text-white",
  tersewa: "bg-neutral-500 text-white",
};

export interface PropertyImage {
  id: number;
  image_url: string;
  is_cover: boolean;
  order: number;
}

export interface Property {
  id: string;
  name: string;
  slug: string;
  description: string;
  type: PropertyType;
  status: PropertyStatus;
  price: number;
  price_unit: PriceUnit;
  address: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  building_size: number | null;
  land_size: number | null;
  contact_name: string;
  contact_phone: string;
  contact_whatsapp: string;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
  cover_image: string | null;
  images: PropertyImage[];
}

export interface AdminProperty extends Property {
  is_published: boolean;
  owner_name: string | null;
  owner_phone: string | null;
  internal_notes: string | null;
  deleted_at: string | null;
}

export interface Paginated<T> {
  data: T[];
  total: number;
  current_page: number;
  last_page: number;
  from: number | null;
  to: number | null;
}

export const FALLBACK_IMAGE = "/placeholder.svg";

/** Kontak perusahaan. Atur lewat .env.local (lihat .env.example). */
export const COMPANY = {
  whatsapp: process.env.NEXT_PUBLIC_COMPANY_WHATSAPP || "6281234567890",
  phone: process.env.NEXT_PUBLIC_COMPANY_PHONE || "+62 812-3456-7890",
  email: process.env.NEXT_PUBLIC_COMPANY_EMAIL || "info@kanepropertybali.com",
};

export function formatRupiah(price: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(price);
}

export function formatPrice(price: number, unit: PriceUnit) {
  const suffix = { total: "", per_bulan: " / bulan", per_tahun: " / tahun" }[unit];
  return formatRupiah(price) + suffix;
}

/** wa.me hanya menerima angka dengan kode negara: 0812-xxx dan +62 812 xxx menjadi 62812xxx. */
export function waLink(phone: string, message: string) {
  const digits = phone.replace(/\D/g, "").replace(/^0/, "62");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
