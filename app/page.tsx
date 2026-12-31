"use client";

import React, { Suspense, useEffect, useRef } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { SlidersHorizontal } from "lucide-react";
import { parseFilters, serializeFilters, useFilterStore } from "@/store/useFilterStore";
import { buildQuery, fetchApi } from "@/utils/api";
import { Paginated, Property } from "@/utils/property";
import Navbar from "@/components/navbar";
import Footer from "@/components/footer";
import FeaturedCarousel from "@/components/featured-carousel";
import PropertyCard from "@/components/property-card";
import PropertyFilter from "@/components/property-filter";
import Reveal from "@/components/reveal";

export default function Home() {
  return (
    // useSearchParams wajib berada di dalam Suspense agar build produksi berhasil
    <Suspense>
      <Listing />
    </Suspense>
  );
}

function Listing() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const grid = useRef<HTMLElement>(null);

  const filters = useFilterStore();
  const { setFilter, replaceFilters, resetFilters } = filters;

  // URL adalah sumber data yang ditampilkan; store menyimpan isi kontrol filter.
  const urlFilters = parseFilters(searchParams);
  const urlQuery = serializeFilters(urlFilters);
  const syncedQuery = useRef<string | null>(null);

  // URL -> store: saat halaman dibuka, tombol kembali, atau link navbar
  useEffect(() => {
    if (urlQuery === syncedQuery.current) return;
    syncedQuery.current = urlQuery;
    replaceFilters(parseFilters(new URLSearchParams(urlQuery)));
  }, [urlQuery, replaceFilters]);

  // store -> URL: ditunda sebentar agar tidak meminta data di setiap ketikan
  const storeQuery = serializeFilters(filters);
  useEffect(() => {
    const timer = setTimeout(() => {
      const query = serializeFilters(useFilterStore.getState());
      if (query === syncedQuery.current) return;
      syncedQuery.current = query;
      router.push(query ? `/?${query}` : "/", { scroll: false });
    }, 350);
    return () => clearTimeout(timer);
  }, [storeQuery, router]);

  const { data: propertiesData, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["properties", urlQuery],
    queryFn: () => fetchApi<Paginated<Property>>(`/properties${urlQuery ? `?${urlQuery}` : ""}`),
    placeholderData: keepPreviousData,
  });

  const { data: featuredData } = useQuery({
    queryKey: ["properties", "featured"],
    queryFn: () => fetchApi<Paginated<Property>>(`/properties${buildQuery({ is_featured: 1, per_page: 5 })}`),
  });

  const featuredList = featuredData?.data || [];
  const propertyList = propertiesData?.data || [];
  const totalPages = propertiesData?.last_page || 1;
  const page = urlFilters.page;

  const goToPage = (next: number) => {
    setFilter("page", next);
    grid.current?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <>
      <Navbar />

      {/* Hero Featured Section */}
      {featuredList.length > 0 && (
        <FeaturedCarousel properties={featuredList} />
      )}

      {/* Main Listing Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Title */}
        <Reveal className="text-center mb-12">
          <h2 className="text-3xl font-bold tracking-widest font-serif uppercase text-[#1A1A1A] gold-border-bottom pb-4">
            Galeri Properti
          </h2>
          <p className="text-xs text-[#1A1A1A]/60 tracking-widest uppercase mt-4 font-sans">
            Temukan investasi impian Anda di Bali
          </p>
        </Reveal>

        <Reveal>
          <PropertyFilter total={propertiesData?.total} isFetching={isFetching} />
        </Reveal>

        {/* Listing Grid */}
        <section ref={grid} className="scroll-mt-24">
          {isLoading ? (
            /* Skeleton Loading Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[...Array(6)].map((_, i) => (
                <div
                  key={i}
                  className="bg-white border border-[#C9A648]/10 rounded-sm overflow-hidden h-[420px] animate-pulse flex flex-col justify-between p-4"
                >
                  <div className="bg-[#1A1A1A]/10 w-full h-[220px] rounded-sm" />
                  <div className="h-4 bg-[#1A1A1A]/10 w-3/4 rounded mt-4" />
                  <div className="h-3 bg-[#1A1A1A]/10 w-1/2 rounded mt-2" />
                  <div className="h-6 bg-[#1A1A1A]/10 w-1/3 rounded mt-4" />
                  <div className="h-10 bg-[#1A1A1A]/10 w-full rounded mt-6" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div role="alert" className="text-center py-20 border border-[#C9A648]/20 bg-white rounded-sm">
              <h3 className="text-lg font-bold font-serif text-[#1A1A1A] tracking-wider uppercase mb-2">Gagal Memuat Properti</h3>
              <p className="text-xs text-[#1A1A1A]/60">{error.message}</p>
              <button
                onClick={() => refetch()}
                className="mt-6 bg-[#1A1A1A] hover:bg-[#C9A648] text-[#F2EEE3] hover:text-[#1A1A1A] border border-[#C9A648]/30 px-6 py-2.5 rounded-sm text-xs font-bold tracking-widest uppercase transition-all duration-300"
              >
                Coba Lagi
              </button>
            </div>
          ) : propertyList.length === 0 ? (
            /* Empty State */
            <div className="text-center py-20 border border-[#C9A648]/20 bg-white rounded-sm">
              <SlidersHorizontal className="h-12 w-12 text-[#C9A648] mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-bold font-serif text-[#1A1A1A] tracking-wider uppercase mb-2">
                Properti Tidak Ditemukan
              </h3>
              <p className="text-xs text-[#1A1A1A]/60 max-w-md mx-auto">
                Kami tidak menemukan properti yang cocok dengan filter pencarian Anda. Silakan coba atur ulang filter atau kata kunci Anda.
              </p>
              <button
                onClick={resetFilters}
                className="mt-6 bg-[#1A1A1A] hover:bg-[#C9A648] text-[#F2EEE3] hover:text-[#1A1A1A] border border-[#C9A648]/30 px-6 py-2.5 rounded-sm text-xs font-bold tracking-widest uppercase transition-all duration-300"
              >
                Reset Semua Filter
              </button>
            </div>
          ) : (
            /* Property List Grid */
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                <AnimatePresence mode="popLayout">
                  {propertyList.map((property, index) => (
                    <PropertyCard key={property.id} property={property} column={index % 3} />
                  ))}
                </AnimatePresence>
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-12">
                  <button
                    disabled={page <= 1}
                    onClick={() => goToPage(page - 1)}
                    className="bg-white border border-[#C9A648]/30 disabled:opacity-30 hover:border-[#C9A648] text-xs font-bold tracking-widest uppercase px-4 py-2.5 rounded-sm transition-all text-[#1A1A1A]"
                  >
                    Sebelumnya
                  </button>
                  <span className="text-xs font-bold tracking-wider text-[#1A1A1A]/70 uppercase mx-4">
                    Halaman {page} dari {totalPages}
                  </span>
                  <button
                    disabled={page >= totalPages}
                    onClick={() => goToPage(page + 1)}
                    className="bg-white border border-[#C9A648]/30 disabled:opacity-30 hover:border-[#C9A648] text-xs font-bold tracking-widest uppercase px-4 py-2.5 rounded-sm transition-all text-[#1A1A1A]"
                  >
                    Selanjutnya
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      <Footer />
    </>
  );
}
