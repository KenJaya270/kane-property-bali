"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { MapPin, BedDouble, Bath, Square, MessageCircle, Phone, ArrowLeft, Loader2, Home } from "lucide-react";
import { buildQuery, fetchApi } from "@/utils/api";
import { FALLBACK_IMAGE, formatPrice, Paginated, Property, STATUS_LABEL, waLink } from "@/utils/property";
import Navbar from "@/components/navbar";
import Footer from "@/components/footer";
import Reveal from "@/components/reveal";
import Maps from "@/components/maps";
import Link from "next/link";

export default function PropertyDetail({ slug, initialData }: { slug: string; initialData?: Property }) {
  const router = useRouter();
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  const { data: property, isLoading, error } = useQuery({
    queryKey: ["properties", "detail", slug],
    queryFn: () => fetchApi<Property>(`/properties/${encodeURIComponent(slug)}`),
    initialData,
  });

  // Satu data lebih banyak, karena properti ini sendiri ikut terambil lalu dibuang
  const { data: recData } = useQuery({
    queryKey: ["properties", "recommendations", property?.city],
    queryFn: () => fetchApi<Paginated<Property>>(`/properties${buildQuery({ city: property?.city, per_page: 4 })}`),
    enabled: !!property?.city,
  });

  const recommendations = (recData?.data || []).filter((p) => p.id !== property?.id).slice(0, 3);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F2EEE3] flex flex-col items-center justify-center">
        <Loader2 className="h-8 w-8 text-[#C9A648] animate-spin mb-4" />
        <span className="text-xs font-bold tracking-widest text-[#1A1A1A]/70 uppercase">
          Memuat Detail Properti...
        </span>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="min-h-screen bg-[#F2EEE3] flex flex-col justify-between">
        <Navbar />
        <div className="max-w-md mx-auto text-center py-20 px-4">
          <h2 className="text-xl font-bold font-serif text-[#1A1A1A] tracking-wider uppercase mb-3">
            Properti Tidak Ditemukan
          </h2>
          <p className="text-xs text-[#1A1A1A]/60 leading-relaxed mb-8">
            Halaman properti yang Anda cari tidak tersedia atau telah dihapus.
          </p>
          <button
            onClick={() => router.push("/")}
            className="inline-flex items-center gap-2 bg-[#1A1A1A] hover:bg-[#C9A648] text-[#F2EEE3] hover:text-[#1A1A1A] border border-[#C9A648]/30 px-6 py-3 rounded-sm text-xs font-bold tracking-widest uppercase transition-all duration-300"
          >
            <ArrowLeft className="h-4 w-4" /> Kembali ke Galeri
          </button>
        </div>
        <Footer />
      </div>
    );
  }

  // Active image URL fallback
  const propertyImages = property.images && property.images.length > 0
    ? property.images
    : [{ id: 0, image_url: property.cover_image || FALLBACK_IMAGE, is_cover: true, order: 0 }];

  const activeImageUrl = propertyImages[activeImageIdx]?.image_url;

  return (
    <div className="bg-[#F2EEE3] min-h-screen flex flex-col justify-between">
      <Navbar />

      <main className="overflow-x-clip max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full flex-1">
        {/* Back Link */}
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-bold tracking-widest uppercase text-[#1A1A1A]/60 hover:text-[#B8923E] mb-8 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Galeri
        </Link>

        {/* Property Title & Header */}
        <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 pb-6 border-b border-[#C9A648]/20">
          <div>
            <div className="flex gap-2.5 mb-3">
              <span className="text-[9px] bg-[#C9A648] text-[#101010] font-bold tracking-widest uppercase px-2.5 py-0.5 rounded-sm">
                {STATUS_LABEL[property.status]}
              </span>
              <span className="text-[9px] bg-[#1A1A1A] text-[#F2EEE3] font-bold tracking-widest uppercase px-2.5 py-0.5 rounded-sm border border-[#C9A648]/30">
                {property.type}
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-wide font-serif text-[#1A1A1A]">
              {property.name}
            </h1>
            <div className="flex items-center gap-1.5 text-xs text-[#1A1A1A]/60 tracking-wider uppercase mt-2 font-medium">
              <MapPin className="h-4 w-4 text-[#C9A648]" />
              {property.address}, {property.city}, Bali
            </div>
          </div>

          <div className="flex flex-col md:items-end">
            <span className="text-[10px] text-[#1A1A1A]/40 uppercase tracking-widest">
              Harga Penawaran
            </span>
            <span className="text-2xl sm:text-3xl font-bold font-serif text-[#B8923E] mt-1">
              {formatPrice(property.price, property.price_unit)}
            </span>
          </div>
        </Reveal>

        {/* Gallery & Quick Specs Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 mb-12">
          {/* Gallery Block */}
          <Reveal from="left" className="lg:col-span-2 flex flex-col gap-4">
            {/* Main Visual */}
            <div className="relative h-[320px] sm:h-[450px] bg-[#101010] border border-[#C9A648]/20 overflow-hidden rounded-sm">
              <img
                src={activeImageUrl}
                alt={property.name}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Thumbnail Selector */}
            {propertyImages.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin">
                {propertyImages.map((img, idx) => (
                  <button
                    key={img.id}
                    onClick={() => setActiveImageIdx(idx)}
                    className={`flex-shrink-0 w-20 h-16 border rounded-sm overflow-hidden transition-all ${
                      activeImageIdx === idx ? "border-[#C9A648] ring-1 ring-[#C9A648]" : "border-[#C9A648]/25 opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img.image_url}
                      alt={`${property.name} thumbnail ${idx}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </Reveal>

          {/* Details & Specs Card */}
          <Reveal from="right" delay={0.1} className="bg-white border border-[#C9A648]/20 p-6 sm:p-8 rounded-sm shadow-sm flex flex-col justify-between">
            <div>
              <h3 className="text-xs font-bold tracking-widest text-[#C9A648] uppercase mb-6 font-serif">
                Spesifikasi Utama
              </h3>

              <div className="grid grid-cols-2 gap-y-6 gap-x-4 border-b border-[#C9A648]/10 pb-6 mb-6">
                {!!property.bedrooms && (
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-[#F7F5EE] border border-[#C9A648]/20 rounded-sm">
                      <BedDouble className="h-4 w-4 text-[#C9A648]" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] text-[#1A1A1A]/40 uppercase tracking-wider">Kamar Tidur</span>
                      <span className="text-xs font-bold text-[#1A1A1A]">{property.bedrooms} Ruangan</span>
                    </div>
                  </div>
                )}

                {!!property.bathrooms && (
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-[#F7F5EE] border border-[#C9A648]/20 rounded-sm">
                      <Bath className="h-4 w-4 text-[#C9A648]" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] text-[#1A1A1A]/40 uppercase tracking-wider">Kamar Mandi</span>
                      <span className="text-xs font-bold text-[#1A1A1A]">{property.bathrooms} Ruangan</span>
                    </div>
                  </div>
                )}

                {!!property.building_size && (
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-[#F7F5EE] border border-[#C9A648]/20 rounded-sm">
                      <Square className="h-4 w-4 text-[#C9A648]" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] text-[#1A1A1A]/40 uppercase tracking-wider">Luas Bangunan</span>
                      <span className="text-xs font-bold text-[#1A1A1A]">{property.building_size} m²</span>
                    </div>
                  </div>
                )}

                {!!property.land_size && (
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-[#F7F5EE] border border-[#C9A648]/20 rounded-sm">
                      <Home className="h-4 w-4 text-[#C9A648]" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] text-[#1A1A1A]/40 uppercase tracking-wider">Luas Tanah</span>
                      <span className="text-xs font-bold text-[#1A1A1A]">{property.land_size} m²</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Agent info */}
              <div className="mb-6">
                <span className="text-[9px] tracking-widest text-[#1A1A1A]/40 uppercase">Agen Penjualan</span>
                <h4 className="text-sm font-bold font-serif text-[#1A1A1A] mt-1">{property.contact_name}</h4>
                <p className="text-[10px] text-[#1A1A1A]/50 font-sans mt-0.5">Spesialis Real Estate Bali</p>
              </div>
            </div>

            {/* CTA Contact Buttons */}
            <div className="flex flex-col gap-3">
              <a
                href={waLink(property.contact_whatsapp, `Halo ${property.contact_name}, saya tertarik dengan properti "${property.name}" di ${property.city}. Bisa berikan informasi lebih lanjut?`)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full bg-[#1A1A1A] hover:bg-[#C9A648] text-[#F2EEE3] hover:text-[#1A1A1A] border border-[#C9A648]/30 py-3.5 rounded-sm text-xs font-bold tracking-widest uppercase transition-all duration-300 flex items-center justify-center gap-2"
              >
                Hubungi via WhatsApp <MessageCircle className="h-4 w-4 fill-current" />
              </a>

              <a
                href={`tel:${property.contact_phone}`}
                className="w-full bg-white hover:bg-[#F7F5EE] text-[#1A1A1A] border border-[#1A1A1A]/20 hover:border-[#1A1A1A] py-3.5 rounded-sm text-xs font-bold tracking-widest uppercase transition-all duration-300 flex items-center justify-center gap-2"
              >
                Telepon Langsung <Phone className="h-4 w-4" />
              </a>
            </div>
          </Reveal>
        </div>

        {/* Description & Maps Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 mb-16">
          {/* Description Block */}
          <Reveal from="left" className="lg:col-span-2">
            <h3 className="text-lg font-bold font-serif text-[#1A1A1A] tracking-wider uppercase mb-4 border-b border-[#C9A648]/20 pb-2">
              Deskripsi Properti
            </h3>
            <p className="text-xs sm:text-sm text-[#1A1A1A]/70 leading-relaxed font-sans whitespace-pre-line">
              {property.description}
            </p>
          </Reveal>

          {/* Maps Block */}
          <Reveal from="right" delay={0.1}>
            <h3 className="text-lg font-bold font-serif text-[#1A1A1A] tracking-wider uppercase mb-4 border-b border-[#C9A648]/20 pb-2">
              Lokasi Properti
            </h3>
            <div className="h-[320px]">
              <Maps
                latitude={property.latitude}
                longitude={property.longitude}
                address={property.address}
                name={property.name}
              />
            </div>
          </Reveal>
        </div>

        {/* Recommendation Section */}
        {recommendations.length > 0 && (
          <section className="border-t border-[#C9A648]/20 pt-12">
            <Reveal>
            <h3 className="text-2xl font-bold font-serif text-[#1A1A1A] tracking-wider uppercase text-center mb-8">
              Rekomendasi Serupa
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="bg-white border border-[#C9A648]/15 hover:border-[#C9A648]/50 rounded-sm overflow-hidden flex flex-col group transition-all duration-300"
                >
                  <Link href={`/properties/${rec.slug}`} className="relative block h-[180px] overflow-hidden">
                    <img
                      src={rec.cover_image || FALLBACK_IMAGE}
                      alt={rec.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute top-2 left-2 flex gap-1">
                      <span className="text-[8px] bg-[#C9A648] text-[#101010] font-bold tracking-wider uppercase px-1.5 py-0.5 rounded-sm">
                        {STATUS_LABEL[rec.status]}
                      </span>
                    </div>
                  </Link>

                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <span className="text-[8px] tracking-widest text-[#C9A648] font-bold uppercase flex items-center gap-1">
                        <MapPin className="h-2.5 w-2.5" />
                        {rec.city}, Bali
                      </span>
                      <Link href={`/properties/${rec.slug}`}>
                        <h4 className="text-sm font-bold font-serif text-[#1A1A1A] mt-1 group-hover:text-[#B8923E] transition-colors leading-tight line-clamp-1">
                          {rec.name}
                        </h4>
                      </Link>
                    </div>

                    <div className="mt-3 pt-3 border-t border-[#C9A648]/10 flex items-center justify-between">
                      <span className="text-xs font-bold font-serif text-[#B8923E]">
                        {formatPrice(rec.price, rec.price_unit)}
                      </span>
                      <Link
                        href={`/properties/${rec.slug}`}
                        className="text-[9px] font-bold tracking-wider text-[#1A1A1A]/70 hover:text-[#C9A648] uppercase transition-colors"
                      >
                        Detail &rarr;
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            </Reveal>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
