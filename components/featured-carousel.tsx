"use client";

import React, { useCallback } from "react";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import Link from "next/link";
import { FALLBACK_IMAGE, formatPrice, Property, STATUS_LABEL } from "@/utils/property";
import { ChevronLeft, ChevronRight, MapPin, Eye } from "lucide-react";

interface FeaturedCarouselProps {
  properties: Property[];
}

export default function FeaturedCarousel({ properties }: FeaturedCarouselProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true }, [
    Autoplay({ delay: 5000, stopOnInteraction: false }),
  ]);

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  if (!properties || properties.length === 0) return null;

  return (
    <div className="relative border-b border-[#C9A648]/20 bg-[#101010] text-[#F2EEE3]">
      {/* Viewport */}
      <div className="overflow-hidden" ref={emblaRef}>
        <div className="flex">
          {properties.map((property) => (
            <div
              key={property.id}
              className="flex-[0_0_100%] min-w-0 relative h-[500px] sm:h-[600px] flex items-center"
            >
              {/* Background Image with Dark Gradient Overlay */}
              <div
                className="absolute inset-0 bg-cover bg-center bg-no-repeat"
                style={{
                  backgroundImage: `url("${property.cover_image || FALLBACK_IMAGE}")`,
                }}
              >
                <div className="absolute inset-0 bg-gradient-to-r from-[#101010] via-[#101010]/80 to-transparent" />
              </div>

              {/* Content Panel (Japanese traditional asymmetrical layout) */}
              <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
                <div className="max-w-2xl border-l-2 border-[#C9A648] pl-6 py-4">
                  {/* Badge */}
                  <span className="inline-block bg-[#C9A648] text-[#101010] text-[10px] font-bold tracking-widest uppercase px-2.5 py-1 mb-4 rounded-sm">
                    UNGGULAN &bull; {STATUS_LABEL[property.status]}
                  </span>

                  {/* Title */}
                  <h2 className="text-3xl sm:text-5xl font-bold tracking-wide font-serif mb-3 text-white leading-tight">
                    {property.name}
                  </h2>

                  {/* Location */}
                  <div className="flex items-center gap-1.5 text-xs text-[#C9A648] tracking-wider uppercase mb-4">
                    <MapPin className="h-3.5 w-3.5" />
                    {property.city}, Bali
                  </div>

                  {/* Description */}
                  <p className="text-xs sm:text-sm text-[#F2EEE3]/80 leading-relaxed font-sans mb-6 line-clamp-3">
                    {property.description}
                  </p>

                  {/* Price and Button */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8">
                    <div className="flex flex-col">
                      <span className="text-[10px] tracking-widest text-[#F2EEE3]/50 uppercase">
                        Penawaran Istimewa
                      </span>
                      <span className="text-xl sm:text-2xl font-bold font-serif text-[#C9A648] mt-1">
                        {formatPrice(property.price, property.price_unit)}
                      </span>
                    </div>

                    <Link
                      href={`/properties/${property.slug}`}
                      className="inline-flex items-center justify-center gap-2 bg-transparent border border-[#C9A648] text-[#C9A648] hover:bg-[#C9A648] hover:text-[#101010] px-6 py-3 rounded-sm text-xs font-bold tracking-widest uppercase transition-all duration-300 self-start sm:self-auto"
                    >
                      Lihat Detail <Eye className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Navigation Buttons */}
      <button
        onClick={scrollPrev}
        className="absolute left-4 top-1/2 -translate-y-1/2 bg-[#1A1A1A]/80 hover:bg-[#C9A648] hover:text-[#101010] border border-[#C9A648]/30 w-10 h-10 rounded-sm hidden sm:flex items-center justify-center text-[#C9A648] transition-all z-20"
        aria-label="Previous slide"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        onClick={scrollNext}
        className="absolute right-4 top-1/2 -translate-y-1/2 bg-[#1A1A1A]/80 hover:bg-[#C9A648] hover:text-[#101010] border border-[#C9A648]/30 w-10 h-10 rounded-sm hidden sm:flex items-center justify-center text-[#C9A648] transition-all z-20"
        aria-label="Next slide"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}
