"use client";

import { motion } from "framer-motion";

/**
 * Terlihat = sudah melewati 12% dari tepi bawah layar. Margin atas yang sangat besar membuat elemen
 * yang sudah lewat ke atas tetap tampil, jadi animasi hanya berbalik saat digulir kembali ke atas.
 */
export const REVEAL_VIEWPORT = { once: false, margin: "100000px 0px -12% 0px" };

const OFFSET = {
  up: { y: 40 },
  left: { x: -32 },
  right: { x: 32 },
  none: {},
};

interface RevealProps {
  children: React.ReactNode;
  from?: keyof typeof OFFSET;
  delay?: number;
  className?: string;
}

/** Memunculkan isinya saat digulir masuk layar, dan menyembunyikannya lagi saat digulir balik. */
export default function Reveal({ children, from = "up", delay = 0, className }: RevealProps) {
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, ...OFFSET[from], transition: { duration: 0.35, ease: "easeIn" } },
        visible: { opacity: 1, x: 0, y: 0, transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] } },
      }}
      initial="hidden"
      whileInView="visible"
      viewport={REVEAL_VIEWPORT}
    >
      {children}
    </motion.div>
  );
}
