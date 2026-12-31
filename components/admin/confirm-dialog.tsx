"use client";

import React, { useEffect, useRef } from "react";

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}

/** Tampilkan dengan merender komponen ini; Esc atau "Batal" memanggil onClose. */
export default function ConfirmDialog({ title, message, confirmLabel, onConfirm, onClose }: ConfirmDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="confirm-title"
      className="m-auto max-w-sm w-[calc(100%-2rem)] bg-white border border-[#C9A648]/40 rounded-sm p-6 shadow-2xl backdrop:bg-black/60"
    >
      <h2 id="confirm-title" className="text-base font-bold font-serif text-[#1A1A1A]">{title}</h2>
      <p className="text-xs text-[#1A1A1A]/70 leading-relaxed mt-2">{message}</p>
      <div className="flex justify-end gap-3 mt-6">
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className="px-4 py-2.5 text-xs font-bold border border-[#1A1A1A]/20 hover:bg-[#F7F5EE] rounded-sm cursor-pointer"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            dialog.current?.close();
          }}
          className="px-4 py-2.5 text-xs font-bold bg-red-800 hover:bg-red-900 text-white rounded-sm cursor-pointer"
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
