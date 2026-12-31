import Link from "next/link";
import Logo from "@/components/logo";
import { COMPANY, waLink } from "@/utils/property";

export default function Navbar() {
  return (
    <header className="bg-[#1A1A1A] border-b border-[#C9A648]/30 sticky top-0 z-50 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        <Link href="/">
          <Logo />
        </Link>

        <a
          href={waLink(COMPANY.whatsapp, "Halo Kane Property Bali, saya tertarik dengan properti Anda.")}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 border border-[#C9A648] text-[#C9A648] hover:bg-[#C9A648] hover:text-[#1A1A1A] px-4 py-2 rounded-sm text-[10px] font-bold tracking-widest uppercase transition-all duration-300"
        >
          Hubungi Kami
        </a>
      </div>
    </header>
  );
}
