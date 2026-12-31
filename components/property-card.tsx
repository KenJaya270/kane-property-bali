import Link from "next/link";
import { motion } from "framer-motion";
import { MapPin, BedDouble, Bath, Square, MessageCircle } from "lucide-react";
import { REVEAL_VIEWPORT } from "@/components/reveal";
import { FALLBACK_IMAGE, formatPrice, Property, STATUS_CLASS, STATUS_LABEL, waLink } from "@/utils/property";

interface PropertyCardProps {
  property: Property;
  column?: number; // posisi di baris, supaya kartu muncul bergantian
  ref?: React.Ref<HTMLElement>;
}

export default function PropertyCard({ property, column = 0, ref }: PropertyCardProps) {
  return (
      <motion.article
        ref={ref}
        variants={{
          hidden: { opacity: 0, y: 40, transition: { duration: 0.35, ease: "easeIn" } },
          visible: { opacity: 1, y: 0, transition: { duration: 0.6, delay: column * 0.1, ease: [0.22, 1, 0.36, 1] } },
        }}
        initial="hidden"
        whileInView="visible"
        viewport={REVEAL_VIEWPORT}
        exit={{ opacity: 0, transition: { duration: 0.2 } }}
        className="bg-white border border-[#C9A648]/20 hover:border-[#C9A648] rounded-sm overflow-hidden flex flex-col group transition-[border-color,box-shadow] duration-300 shadow-md hover:shadow-lg"
      >
        {/* Property Cover Image */}
        <Link href={`/properties/${property.slug}`} className="relative block h-[220px] overflow-hidden">
          <img
            src={property.cover_image || FALLBACK_IMAGE}
            alt={property.name}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          {/* Status Badge */}
          <div className="absolute top-3 left-3 flex gap-2">
            <span
              className={`text-[9px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-sm ${STATUS_CLASS[property.status]}`}
            >
              {STATUS_LABEL[property.status]}
            </span>
            <span className="text-[9px] bg-white/95 text-[#1A1A1A] font-bold tracking-wider uppercase px-2 py-0.5 rounded-sm shadow-sm">
              {property.type}
            </span>
          </div>
        </Link>

        {/* Card Content */}
        <div className="p-5 flex-1 flex flex-col justify-between">
          <div>
            {/* Location */}
            <span className="text-[9px] tracking-widest text-[#C9A648] font-bold uppercase flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {property.city}, Bali
            </span>

            {/* Title */}
            <Link href={`/properties/${property.slug}`}>
              <h3 className="text-lg font-bold font-serif text-[#1A1A1A] mt-2 group-hover:text-[#B8923E] transition-colors leading-tight line-clamp-1">
                {property.name}
              </h3>
            </Link>

            {/* Description */}
            <p className="text-[11px] text-[#1A1A1A]/60 font-sans mt-2 line-clamp-2 leading-relaxed">
              {property.description}
            </p>

            {/* Specifications */}
            {!!(property.bedrooms || property.bathrooms || property.building_size || property.land_size) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#1A1A1A]/70 text-[10px] tracking-wider mt-4 pt-4 border-t border-[#C9A648]/10">
                {!!property.bedrooms && (
                  <span className="flex items-center gap-1">
                    <BedDouble className="h-3 w-3 text-[#C9A648]" /> {property.bedrooms} KT
                  </span>
                )}
                {!!property.bathrooms && (
                  <span className="flex items-center gap-1">
                    <Bath className="h-3 w-3 text-[#C9A648]" /> {property.bathrooms} KM
                  </span>
                )}
                {!!property.building_size && (
                  <span className="flex items-center gap-1">
                    <Square className="h-3 w-3 text-[#C9A648]" /> LB {property.building_size} m²
                  </span>
                )}
                {!!property.land_size && (
                  <span className="flex items-center gap-1">
                    <Square className="h-3 w-3 text-[#C9A648]" /> LT {property.land_size} m²
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Price & Action */}
          <div className="mt-5 pt-4 border-t border-[#C9A648]/10 flex items-center justify-between gap-2">
            <div className="flex flex-col">
              <span className="text-[9px] text-[#1A1A1A]/40 uppercase tracking-widest">
                Harga
              </span>
              <span className="text-sm font-bold font-serif text-[#B8923E] mt-0.5">
                {formatPrice(property.price, property.price_unit)}
              </span>
            </div>

            <a
              href={waLink(property.contact_whatsapp, `Halo ${property.contact_name}, saya tertarik dengan properti "${property.name}" yang saya lihat di Kane Property Bali. Mohon info lebih lanjut.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-[#1A1A1A] hover:bg-[#C9A648] text-[#F2EEE3] hover:text-[#1A1A1A] border border-[#C9A648]/20 hover:border-[#C9A648] px-3.5 py-2 rounded-sm text-[10px] font-bold tracking-widest uppercase transition-all duration-300 flex items-center gap-1.5"
            >
              Hubungi <MessageCircle className="h-3.5 w-3.5 fill-current" />
            </a>
          </div>
        </div>
      </motion.article>
  );
}
