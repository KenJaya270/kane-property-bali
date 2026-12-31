"use client";

import React, { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import type { Map as LeafletMap, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";

interface MapsProps {
  latitude?: number | null;
  longitude?: number | null;
  address?: string;
  name?: string;
  interactive?: boolean;
  onLocationSelect?: (lat: number, lng: number) => void;
}

const GOOGLE_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
const BALI_CENTER: [number, number] = [-8.6, 115.17];
const PIN = `<svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg"><path d="M16 1C7.7 1 1 7.6 1 15.8 1 26.500 16 39 16 39s15-12.500 15-23.200C31 7.600 24.300 1 16 1z" fill="#1A1A1A" stroke="#C9A648" stroke-width="2"/><circle cx="16" cy="15.500" r="5" fill="#C9A648"/></svg>`;

/** Peta OpenStreetMap; dalam mode interactive, klik atau geser pin untuk memilih lokasi. */
function LeafletView({ latitude, longitude, interactive, onLocationSelect }: MapsProps) {
  const container = useRef<HTMLDivElement>(null);
  const [leaflet, setLeaflet] = useState<{ L: typeof import("leaflet"); map: LeafletMap } | null>(null);
  const marker = useRef<Marker | null>(null);
  const onSelect = useRef(onLocationSelect);

  useEffect(() => {
    onSelect.current = onLocationSelect;
  }, [onLocationSelect]);

  useEffect(() => {
    let map: LeafletMap | undefined;
    let cancelled = false;

    // Leaflet butuh `window`, jadi hanya dimuat di browser
    import("leaflet").then(({ default: L }) => {
      if (cancelled || !container.current) return;
      map = L.map(container.current, { scrollWheelZoom: false }).setView(BALI_CENTER, 10);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      setLeaflet({ L, map });
    });

    return () => {
      cancelled = true;
      marker.current = null;
      map?.remove();
    };
  }, []);

  useEffect(() => {
    if (!leaflet || !interactive) return;
    const pick = (e: { latlng: { lat: number; lng: number } }) =>
      onSelect.current?.(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    leaflet.map.on("click", pick);
    return () => {
      leaflet.map.off("click", pick);
    };
  }, [leaflet, interactive]);

  useEffect(() => {
    if (!leaflet) return;
    const { L, map } = leaflet;

    if (latitude == null || longitude == null) {
      marker.current?.remove();
      marker.current = null;
      return;
    }

    if (marker.current) {
      marker.current.setLatLng([latitude, longitude]);
      if (!map.getBounds().contains([latitude, longitude])) map.panTo([latitude, longitude]);
      return;
    }

    const pin = L.marker([latitude, longitude], {
      draggable: interactive,
      icon: L.divIcon({ html: PIN, className: "", iconSize: [32, 40], iconAnchor: [16, 40] }),
    }).addTo(map);
    pin.on("dragend", () => {
      const { lat, lng } = pin.getLatLng();
      onSelect.current?.(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
    });
    marker.current = pin;
    map.setView([latitude, longitude], Math.max(map.getZoom(), 15));
  }, [leaflet, latitude, longitude, interactive]);

  return <div ref={container} className="absolute inset-0" />;
}

export default function Maps(props: MapsProps) {
  const { address = "", name = "Properti", interactive = false } = props;
  const valid =
    props.latitude != null && props.longitude != null &&
    Math.abs(props.latitude) <= 90 && Math.abs(props.longitude) <= 180;
  const latitude = valid ? props.latitude : null;
  const longitude = valid ? props.longitude : null;

  return (
    <div className="w-full h-full border border-[#C9A648]/30 bg-[#F7F5EE] overflow-hidden rounded-sm flex flex-col">
      {/* isolate: lapisan peta tidak boleh menutupi navbar */}
      <div className="flex-1 relative isolate min-h-0">
        {GOOGLE_KEY && valid && !interactive ? (
          <iframe
            title={`Peta ${name}`}
            className="absolute inset-0 w-full h-full border-0"
            loading="lazy"
            allowFullScreen
            src={`https://www.google.com/maps/embed/v1/place?key=${GOOGLE_KEY}&q=${latitude},${longitude}&zoom=15`}
          />
        ) : valid || interactive ? (
          <LeafletView {...props} latitude={latitude} longitude={longitude} />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-[#1A1A1A]/50 p-4 text-center">
            Hubungi agen untuk lokasi persis properti ini.
          </div>
        )}
      </div>

      <div className="bg-[#101010] border-t border-[#C9A648]/30 p-3 flex items-center justify-between gap-3">
        <span className="text-[11px] text-[#F2EEE3]/80 min-w-0 line-clamp-2">
          {interactive
            ? valid ? `${latitude}, ${longitude} (geser pin untuk menyesuaikan)` : "Klik peta untuk menetapkan lokasi properti"
            : address}
        </span>
        {valid && (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 flex items-center gap-1.5 bg-[#C9A648] hover:bg-[#B8923E] text-[#101010] text-[11px] font-bold tracking-wider py-1.5 px-3 rounded-sm transition-colors uppercase"
          >
            Google Maps <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </div>
  );
}
