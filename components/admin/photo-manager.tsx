"use client";

import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Star, Upload, X } from "lucide-react";
import { toast } from "sonner";

export interface Photo {
  key: string;
  url: string;
  isCover: boolean;
  id?: number; // foto yang sudah tersimpan
  file?: File; // foto baru
}

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_SIZE = 20 * 1024 * 1024; // diperkecil dulu sebelum dikirim (utils/photo.ts)
const MAX_GIF = 4 * 1024 * 1024; // GIF dikirim apa adanya
const MAX_NEW = 20;

/** Selalu ada satu cover selama masih ada foto. */
const ensureCover = (photos: Photo[]) =>
  photos.length && !photos.some((p) => p.isCover) ? photos.map((p, i) => ({ ...p, isCover: i === 0 })) : photos;

export default function PhotoManager({ photos, onChange }: { photos: Photo[]; onChange: (photos: Photo[]) => void }) {
  const [dragged, setDragged] = useState<number | null>(null);

  const addFiles = (files: File[]) => {
    const valid = files.filter((file) => {
      if (!ACCEPTED.includes(file.type)) toast.error(`${file.name}: format harus JPEG, PNG, WEBP, atau GIF.`);
      else if (file.type === "image/gif" && file.size > MAX_GIF) toast.error(`${file.name}: GIF maksimal 4 MB.`);
      else if (file.size > MAX_SIZE) toast.error(`${file.name}: ukuran melebihi 20 MB.`);
      else return true;
      return false;
    });
    const room = MAX_NEW - photos.filter((p) => p.file).length;
    if (valid.length > room) toast.error(`Maksimal ${MAX_NEW} foto baru sekali simpan.`);

    const added = valid.slice(0, room).map((file) => ({
      key: crypto.randomUUID?.() ?? `${file.name}-${Math.random()}`,
      file,
      url: URL.createObjectURL(file),
      isCover: false,
    }));
    onChange(ensureCover([...photos, ...added]));
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= photos.length || from === to) return;
    const next = [...photos];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };

  const remove = (photo: Photo) => {
    if (photo.file) URL.revokeObjectURL(photo.url);
    onChange(ensureCover(photos.filter((p) => p.key !== photo.key)));
  };

  return (
    <div className="space-y-3">
      <span className="block text-[10px] tracking-widest text-[#1A1A1A]/70 uppercase font-bold">Foto Properti</span>

      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files.length) addFiles(Array.from(e.dataTransfer.files));
        }}
        className="block border border-dashed border-[#C9A648]/50 bg-[#F7F5EE]/40 hover:bg-[#F7F5EE] p-5 text-center rounded-sm cursor-pointer transition-colors focus-within:border-[#C9A648]"
      >
        <Upload className="h-6 w-6 text-[#C9A648] mx-auto mb-2" />
        <span className="block text-xs font-semibold text-[#1A1A1A]/70">Pilih atau tarik foto ke sini</span>
        <span className="block text-[11px] text-[#1A1A1A]/50 mt-1">JPEG, PNG, WEBP, GIF. Maks 20 MB, foto besar diperkecil otomatis</span>
        <input
          type="file"
          multiple
          accept={ACCEPTED.join(",")}
          className="sr-only"
          onChange={(e) => {
            addFiles(Array.from(e.target.files ?? []));
            e.target.value = ""; // supaya file yang sama bisa dipilih lagi
          }}
        />
      </label>

      {photos.length > 0 && (
        <>
          <p className="text-[11px] text-[#1A1A1A]/50">Tarik foto untuk mengurutkan, klik bintang untuk memilih cover.</p>
          <ul className="grid grid-cols-2 gap-2">
            {photos.map((photo, index) => (
              <li
                key={photo.key}
                draggable
                onDragStart={() => setDragged(index)}
                onDragEnd={() => setDragged(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragged !== null) move(dragged, index);
                  setDragged(null);
                }}
                className={`relative border rounded-sm overflow-hidden cursor-move ${
                  photo.isCover ? "border-[#C9A648] ring-1 ring-[#C9A648]" : "border-[#C9A648]/25"
                } ${dragged === index ? "opacity-40" : ""}`}
              >
                <img src={photo.url} alt={`Foto ${index + 1}`} draggable={false} className="w-full h-24 object-cover" />
                {photo.file && (
                  <span className="absolute top-1 left-1 bg-[#101010]/80 text-[#F2EEE3] text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-sm">
                    Baru
                  </span>
                )}
                <div className="flex justify-between bg-[#F7F5EE] p-1">
                  <IconButton label={`Geser foto ${index + 1} ke kiri`} disabled={index === 0} onClick={() => move(index, index - 1)}>
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </IconButton>
                  <IconButton
                    label={photo.isCover ? `Foto ${index + 1} adalah cover` : `Jadikan foto ${index + 1} cover`}
                    onClick={() => onChange(photos.map((p) => ({ ...p, isCover: p.key === photo.key })))}
                  >
                    <Star className={`h-3.5 w-3.5 ${photo.isCover ? "fill-[#C9A648] text-[#B8923E]" : ""}`} />
                  </IconButton>
                  <IconButton label={`Hapus foto ${index + 1}`} onClick={() => remove(photo)}>
                    <X className="h-3.5 w-3.5 text-red-700" />
                  </IconButton>
                  <IconButton
                    label={`Geser foto ${index + 1} ke kanan`}
                    disabled={index === photos.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </IconButton>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function IconButton({ label, children, ...props }: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className="p-1 text-[#1A1A1A]/60 hover:text-[#1A1A1A] disabled:opacity-20 cursor-pointer"
      {...props}
    >
      {children}
    </button>
  );
}
