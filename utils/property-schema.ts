import * as zod from "zod";
import { PROPERTY_STATUSES, PROPERTY_TYPES } from "@/utils/property";

export const toNumber = (value: unknown) => (value === "" || value === null || value === undefined ? null : Number(value));

const optionalNumber = (integer = false) =>
  zod.preprocess(
    toNumber,
    (integer ? zod.number("Harus berupa angka").int("Harus bilangan bulat") : zod.number("Harus berupa angka"))
      .min(0, "Tidak boleh negatif")
      .nullable(),
  );

const coordinate = (limit: number) =>
  zod.preprocess(
    toNumber,
    zod.number("Harus berupa angka").min(-limit, `Minimal -${limit}`).max(limit, `Maksimal ${limit}`).nullable(),
  );

/** Dipakai form admin dan API, supaya aturannya selalu sama. */
export const propertySchema = zod
  .object({
    name: zod.string().trim().min(3, "Nama properti minimal 3 karakter"),
    description: zod.string().trim().min(10, "Deskripsi minimal 10 karakter"),
    type: zod.enum(PROPERTY_TYPES),
    status: zod.enum(PROPERTY_STATUSES),
    price: zod.preprocess(toNumber, zod.number("Harga wajib diisi").min(1, "Harga wajib diisi")),
    price_unit: zod.enum(["total", "per_bulan", "per_tahun"]),
    address: zod.string().trim().min(5, "Alamat minimal 5 karakter"),
    city: zod.string().trim().min(3, "Kota/Area minimal 3 karakter"),
    latitude: coordinate(90),
    longitude: coordinate(180),
    bedrooms: optionalNumber(true),
    bathrooms: optionalNumber(true),
    building_size: optionalNumber(),
    land_size: optionalNumber(),
    contact_name: zod.string().trim().min(2, "Nama kontak minimal 2 karakter"),
    contact_phone: zod.string().trim().min(5, "Telepon minimal 5 karakter"),
    contact_whatsapp: zod.string().trim().regex(/^[+\d\s()-]{8,}$/, "Nomor WhatsApp tidak valid"),
    is_featured: zod.boolean(),
    is_published: zod.boolean(),
    owner_name: zod.string(),
    owner_phone: zod.string(),
    internal_notes: zod.string(),
  })
  .superRefine((data, ctx) => {
    if (["disewa", "tersewa"].includes(data.status) && data.price_unit === "total") {
      ctx.addIssue({ code: "custom", path: ["price_unit"], message: "Pilih per bulan atau per tahun" });
    }
    if (["dijual", "terjual"].includes(data.status) && data.price_unit !== "total") {
      ctx.addIssue({ code: "custom", path: ["price_unit"], message: "Properti dijual memakai harga total" });
    }
    if ((data.latitude === null) !== (data.longitude === null)) {
      ctx.addIssue({
        code: "custom",
        path: [data.latitude === null ? "latitude" : "longitude"],
        message: "Isi latitude dan longitude",
      });
    }
  });
