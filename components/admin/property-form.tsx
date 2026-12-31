"use client";

import React, { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type * as zod from "zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import Maps from "@/components/maps";
import PhotoManager, { Photo } from "@/components/admin/photo-manager";
import { fetchApi } from "@/utils/api";
import {
  AdminProperty, COMPANY, formatPrice, PROPERTY_STATUSES, STATUS_LABEL,
} from "@/utils/property";
import { uploadPhoto } from "@/utils/photo";
import { propertySchema, toNumber } from "@/utils/property-schema";
import { AdminStats } from "@/components/admin/types";

type FormInput = zod.input<typeof propertySchema>;
type FormOutput = zod.output<typeof propertySchema>;

function defaultValues(property: AdminProperty | undefined): FormInput {
  return {
    name: property?.name ?? "",
    description: property?.description ?? "",
    type: property?.type ?? "villa",
    status: property?.status ?? "dijual",
    price: property?.price ?? "",
    price_unit: property?.price_unit ?? "total",
    address: property?.address ?? "",
    city: property?.city ?? "",
    latitude: property?.latitude ?? "",
    longitude: property?.longitude ?? "",
    bedrooms: property?.bedrooms ?? "",
    bathrooms: property?.bathrooms ?? "",
    building_size: property?.building_size ?? "",
    land_size: property?.land_size ?? "",
    contact_name: property?.contact_name ?? "Ken Jaya Kusuma",
    contact_phone: property?.contact_phone ?? COMPANY.phone,
    contact_whatsapp: property?.contact_whatsapp ?? COMPANY.whatsapp,
    is_featured: property?.is_featured ?? false,
    is_published: property?.is_published ?? true,
    owner_name: property?.owner_name ?? "",
    owner_phone: property?.owner_phone ?? "",
    internal_notes: property?.internal_notes ?? "",
  };
}

/** Form tambah (tanpa `property`) dan edit properti. */
export default function PropertyForm({ property }: { property?: AdminProperty }) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [photos, setPhotos] = useState<Photo[]>(() =>
    (property?.images ?? []).map((image) => ({
      key: String(image.id), id: image.id, url: image.image_url, isCover: image.is_cover,
    })),
  );

  // Bebaskan pratinjau foto baru saat form ditutup
  const latestPhotos = useRef(photos);
  useEffect(() => {
    latestPhotos.current = photos;
  }, [photos]);
  useEffect(() => () => latestPhotos.current.forEach((p) => p.file && URL.revokeObjectURL(p.url)), []);

  const { data: stats } = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: () => fetchApi<AdminStats>("/admin/stats"),
  });
  const cities = stats?.cities ?? [];

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(propertySchema),
    defaultValues: defaultValues(property),
  });
  const [latitude, longitude, price, priceUnit] = useWatch({
    control, name: ["latitude", "longitude", "price", "price_unit"],
  });

  // Foto yang sudah terunggah tidak dikirim ulang bila penyimpanan perlu dicoba lagi
  const uploaded = useRef(new Map<string, string>());
  const [progress, setProgress] = useState("");

  const uploadPhotos = async () => {
    const pending = photos.filter((photo) => photo.file && !uploaded.current.has(photo.key));
    let done = 0;
    const worker = async () => {
      for (let photo = pending.shift(); photo; photo = pending.shift()) {
        uploaded.current.set(photo.key, await uploadPhoto(photo.file!));
        setProgress(`Mengunggah foto ${++done}/${total}`);
      }
    };
    const total = pending.length;
    if (total) setProgress(`Mengunggah foto 0/${total}`);
    try {
      await Promise.all([worker(), worker(), worker()]); // tiga foto sekaligus
    } finally {
      setProgress("");
    }
  };

  const mutation = useMutation({
    mutationFn: async (data: FormOutput) => {
      await uploadPhotos();
      const body = toFormData(data);
      return fetchApi<AdminProperty>(property ? `/admin/properties/${property.id}` : "/admin/properties", { method: "POST", body });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      queryClient.invalidateQueries({ queryKey: ["properties"] });
      toast.success(property ? "Properti berhasil diperbarui!" : "Properti berhasil ditambahkan!");
      router.push("/admin/properties");
    },
    onError: (error) => toast.error(error.message),
  });

  const toFormData = (data: FormOutput) => {
    const body = new FormData();

    // Nilai kosong tetap dikirim, supaya data yang dihapus di form ikut terhapus di database
    Object.entries(data).forEach(([key, value]) => body.append(key, value === null ? "" : String(value)));

    let newIndex = 0;
    photos.forEach((photo) => {
      if (photo.file) {
        body.append("images[]", uploaded.current.get(photo.key)!);
        body.append("image_order[]", `new:${newIndex}`);
        if (photo.isCover) body.append("cover_new_index", String(newIndex));
        newIndex++;
      } else {
        body.append("image_order[]", String(photo.id));
        if (photo.isCover) body.append("cover_image_id", String(photo.id));
      }
    });
    property?.images
      .filter((image) => !photos.some((photo) => photo.id === image.id))
      .forEach((image) => body.append("deleted_images[]", String(image.id)));

    return body;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/properties"
          aria-label="Kembali ke daftar"
          className="p-2 border border-[#C9A648]/35 hover:bg-[#C9A648] hover:text-[#101010] text-[#1A1A1A] rounded-sm transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-2xl font-bold font-serif text-[#1A1A1A] tracking-wider uppercase">
          {property ? "Edit Properti" : "Tambah Properti"}
        </h1>
      </div>

      <form noValidate onSubmit={handleSubmit((data) => mutation.mutate(data), () => toast.error("Periksa kembali isian yang ditandai merah."))} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Core fields - Left/Center Column */}
        <div className="lg:col-span-2 space-y-6 bg-white border border-[#C9A648]/20 p-6 sm:p-8 rounded-sm shadow-sm">
          <h3 className="text-sm font-bold font-serif text-[#C9A648] uppercase tracking-widest border-b border-[#C9A648]/10 pb-2 mb-4">
            Informasi Dasar
          </h3>

          {/* Title */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Nama Properti *</label>
            <input
              type="text"
              placeholder="e.g. Zen Traditional Villa Ubud"
              {...register("name")}
              className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
            />
            {errors.name && (
              <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{errors.name.message}</span>
            )}
          </div>

          {/* Desc */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Deskripsi Lengkap *</label>
            <textarea
              rows={6}
              placeholder="Jelaskan properti secara mendalam, sertakan fitur unik, nuansa arsitektur, dan fasilitas sekitar..."
              {...register("description")}
              className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
            />
            {errors.description && (
              <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{errors.description.message}</span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Type */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Tipe Properti *</label>
              <select
                {...register("type")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors cursor-pointer"
              >
                <option value="villa">Villa</option>
                <option value="rumah">Rumah</option>
                <option value="apartemen">Apartemen</option>
                <option value="hotel">Hotel</option>
                <option value="ruko">Ruko</option>
                <option value="tanah">Tanah</option>
                <option value="lainnya">Lainnya</option>
              </select>
            </div>

            {/* Status */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Status Penawaran *</label>
              <select
                {...register("status")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors cursor-pointer"
              >
                {PROPERTY_STATUSES.map((value) => (
                  <option key={value} value={value}>{STATUS_LABEL[value]}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Price */}
            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Harga (Rupiah) *</label>
              <input
                type="number"
                placeholder="e.g. 5000000000"
                {...register("price")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
              />
              {Number(price) > 0 && <span className="text-[11px] text-[#B8923E] font-bold">{formatPrice(Number(price), priceUnit)}</span>}
              {errors.price && (
                <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{errors.price.message}</span>
              )}
            </div>

            {/* Price Unit */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Satuan Harga</label>
              <select
                {...register("price_unit")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors cursor-pointer"
              >
                <option value="total">Total (Beli Putus)</option>
                <option value="per_bulan">Per Bulan (Sewa)</option>
                <option value="per_tahun">Per Tahun (Sewa)</option>
              </select>
              {errors.price_unit && (
                <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{errors.price_unit.message}</span>
              )}
            </div>
          </div>

          <h3 className="text-sm font-bold font-serif text-[#C9A648] uppercase tracking-widest border-b border-[#C9A648]/10 pb-2 pt-6 mb-4">
            Spesifikasi Detail (Boleh Dikosongkan)
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {/* KT */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Kamar Tidur</label>
              <input
                type="number"
                placeholder="KT"
                {...register("bedrooms")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
              />
              {errors.bedrooms && (
                <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{errors.bedrooms.message}</span>
              )}
            </div>

            {/* KM */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Kamar Mandi</label>
              <input
                type="number"
                placeholder="KM"
                {...register("bathrooms")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
              />
              {errors.bathrooms && (
                <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{errors.bathrooms.message}</span>
              )}
            </div>

            {/* LB */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">L. Bangunan (m²)</label>
              <input
                type="number"
                step="any"
                placeholder="LB"
                {...register("building_size")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
              />
              {errors.building_size && (
                <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{errors.building_size.message}</span>
              )}
            </div>

            {/* LT */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">L. Tanah (m²)</label>
              <input
                type="number"
                step="any"
                placeholder="LT"
                {...register("land_size")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
              />
              {errors.land_size && (
                <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{errors.land_size.message}</span>
              )}
            </div>
          </div>

          <h3 className="text-sm font-bold font-serif text-[#C9A648] uppercase tracking-widest border-b border-[#C9A648]/10 pb-2 pt-6 mb-4">
            Alamat & Lokasi Peta
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* City */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Kota / Area *</label>
              <input
                type="text"
                placeholder="e.g. Ubud atau Canggu"
                list="daftar-area"
                {...register("city")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
              />
              <datalist id="daftar-area">
                {cities.map((c) => <option key={c} value={c} />)}
              </datalist>
              {errors.city && (
                <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{errors.city.message}</span>
              )}
            </div>

            {/* Address */}
            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Alamat Lengkap *</label>
              <input
                type="text"
                placeholder="e.g. Jl. Raya Sanggingan No. 45"
                {...register("address")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
              />
              {errors.address && (
                <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{errors.address.message}</span>
              )}
            </div>
          </div>

          {/* Coordinate selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Latitude</label>
              <input
                type="number"
                step="any"
                placeholder="e.g. -8.498875"
                {...register("latitude")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
              />
              {errors.latitude && (
                <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{errors.latitude.message}</span>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Longitude</label>
              <input
                type="number"
                step="any"
                placeholder="e.g. 115.251412"
                {...register("longitude")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
              />
              {errors.longitude && (
                <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{errors.longitude.message}</span>
              )}
            </div>
          </div>

          {/* Interactive Picker Map */}
          <div className="h-[360px]">
            <Maps
              latitude={toNumber(latitude)}
              longitude={toNumber(longitude)}
              interactive
              onLocationSelect={(lat, lng) => {
                setValue("latitude", lat, { shouldDirty: true });
                setValue("longitude", lng, { shouldDirty: true });
              }}
            />
          </div>
        </div>

        {/* Media Upload & Agent Details - Right Column */}
        <div className="space-y-6">
          {/* Settings and Media */}
          <div className="bg-white border border-[#C9A648]/20 p-6 rounded-sm shadow-sm space-y-6">
            <h3 className="text-sm font-bold font-serif text-[#C9A648] uppercase tracking-widest border-b border-[#C9A648]/10 pb-2">
              Media & Setelan
            </h3>

            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" {...register("is_published")} className="w-4 h-4 mt-0.5 accent-[#C9A648]" />
              <span>
                <span className="block text-xs font-bold uppercase tracking-wider">Tayangkan di Website</span>
                <span className="block text-[11px] text-[#1A1A1A]/50 mt-0.5">Jika tidak dicentang, tersimpan sebagai draf.</span>
              </span>
            </label>

            {/* Featured toggle */}
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="is_featured"
                {...register("is_featured")}
                className="w-4 h-4 text-[#C9A648] bg-[#F7F5EE] border-[#C9A648]/30 rounded-sm focus:ring-0 focus:ring-offset-0 cursor-pointer"
              />
              <label htmlFor="is_featured" className="text-xs font-bold uppercase tracking-wider text-[#1A1A1A] cursor-pointer">
                Tandai Sebagai Unggulan
              </label>
            </div>

            <PhotoManager photos={photos} onChange={setPhotos} />
          </div>

          {/* Agent Info card */}
          <div className="bg-white border border-[#C9A648]/20 p-6 rounded-sm shadow-sm space-y-6">
            <h3 className="text-sm font-bold font-serif text-[#C9A648] uppercase tracking-widest border-b border-[#C9A648]/10 pb-2">
              Narahubung & Agen
            </h3>

            {/* Contact Name */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Nama Lengkap Agen *</label>
              <input
                type="text"
                placeholder="e.g. Ken Jaya Kusuma"
                {...register("contact_name")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
              />
              {errors.contact_name && (
                <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{errors.contact_name.message}</span>
              )}
            </div>

            {/* Direct Phone */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">No. Telepon Agen *</label>
              <input
                type="text"
                placeholder="e.g. +6281234567890"
                {...register("contact_phone")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
              />
              {errors.contact_phone && (
                <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{errors.contact_phone.message}</span>
              )}
            </div>

            {/* Direct WhatsApp */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">No. WhatsApp Agen *</label>
              <input
                type="text"
                placeholder="e.g. 6281234567890"
                {...register("contact_whatsapp")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
              />
              {errors.contact_whatsapp && (
                <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{errors.contact_whatsapp.message}</span>
              )}
            </div>
          </div>

          {/* Internal data */}
          <div className="bg-white border border-[#C9A648]/20 p-6 rounded-sm shadow-sm space-y-6">
            <div className="border-b border-[#C9A648]/10 pb-2">
              <h3 className="text-sm font-bold font-serif text-[#C9A648] uppercase tracking-widest">Data Internal</h3>
              <p className="text-[11px] text-[#1A1A1A]/50 mt-1">Hanya terlihat di panel admin, tidak pernah tampil di website.</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Nama Pemilik</label>
              <input
                type="text"
                placeholder="Nama pemilik properti"
                {...register("owner_name")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Telepon Pemilik</label>
              <input
                type="text"
                placeholder="e.g. 0812 3456 7890"
                {...register("owner_phone")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Catatan</label>
              <textarea
                rows={4}
                placeholder="Harga dasar, komisi, status sertifikat, jadwal survei..."
                {...register("internal_notes")}
                className="bg-[#F7F5EE] border border-[#C9A648]/20 focus:border-[#C9A648] text-xs py-2.5 px-3 rounded-sm focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => router.push("/admin/properties")}
              className="flex-1 bg-white hover:bg-[#F7F5EE] text-[#1A1A1A] border border-[#1A1A1A]/20 py-3.5 rounded-sm text-xs font-bold tracking-widest uppercase transition-colors duration-300 text-center cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex-[2_2_0%] bg-[#1A1A1A] hover:bg-[#C9A648] text-[#F2EEE3] hover:text-[#101010] border border-[#C9A648]/30 py-3.5 rounded-sm text-xs font-bold tracking-widest uppercase transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
            >
              {mutation.isPending ? (
                <>
                  {progress || "Menyimpan"} <Loader2 className="h-4.5 w-4.5 animate-spin" />
                </>
              ) : (
                "Simpan Properti"
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
