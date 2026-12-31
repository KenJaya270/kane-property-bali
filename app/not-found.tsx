import Link from "next/link";
import Footer from "@/components/footer";
import Navbar from "@/components/navbar";

export default function NotFound() {
  return (
    <>
      <Navbar />
      <main className="flex-1 max-w-md mx-auto text-center py-24 px-4">
        <h1 className="text-xl font-bold font-serif tracking-wider uppercase mb-3">Halaman Tidak Ditemukan</h1>
        <p className="text-xs text-[#1A1A1A]/60 leading-relaxed mb-8">
          Halaman atau properti yang Anda cari tidak tersedia atau sudah tidak ditayangkan.
        </p>
        <Link
          href="/"
          className="inline-block bg-[#1A1A1A] hover:bg-[#C9A648] text-[#F2EEE3] hover:text-[#1A1A1A] border border-[#C9A648]/30 px-6 py-3 rounded-sm text-xs font-bold tracking-widest uppercase transition-all duration-300"
        >
          Lihat Semua Properti
        </Link>
      </main>
      <Footer />
    </>
  );
}
