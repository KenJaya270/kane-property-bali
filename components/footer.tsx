import Logo from "@/components/logo";
import Link from "next/link";
import Reveal from "@/components/reveal";
import { COMPANY } from "@/utils/property";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer id="tentang" className="bg-[#101010] border-t border-[#C9A648]/30 text-[#F2EEE3]/70 font-sans mt-auto">
      <Reveal className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Logo & Description */}
          <div className="md:col-span-2 flex flex-col gap-4">
            <Logo />
            <p className="text-xs leading-relaxed max-w-sm text-[#F2EEE3]/65 mt-2">
              Menghadirkan esensi kemewahan yang tenang dan keindahan zen minimalis ke dalam pasar real estate Bali. Kami memfasilitasi transaksi properti eksklusif dengan komitmen kejujuran dan layanan premium.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-xs font-bold tracking-widest text-[#C9A648] uppercase mb-4 font-serif">
              Navigasi
            </h4>
            <ul className="flex flex-col gap-2.5 text-xs">
              <li>
                <Link href="/" className="hover:text-[#C9A648] transition-colors">
                  Semua Properti
                </Link>
              </li>
              <li>
                <Link href="/?status=dijual" className="hover:text-[#C9A648] transition-colors">
                  Properti Dijual
                </Link>
              </li>
              <li>
                <Link href="/?status=disewa" className="hover:text-[#C9A648] transition-colors">
                  Properti Disewa
                </Link>
              </li>
              <li>
                <a href="#tentang" className="hover:text-[#C9A648] transition-colors">
                  Tentang Kami
                </a>
              </li>
            </ul>
          </div>

          {/* Contacts */}
          <div>
            <h4 className="text-xs font-bold tracking-widest text-[#C9A648] uppercase mb-4 font-serif">
              Kontak
            </h4>
            <ul className="flex flex-col gap-2.5 text-xs text-[#F2EEE3]/65">
              <li>Canggu, Bali, Indonesia</li>
              <li>WhatsApp: +{COMPANY.whatsapp}</li>
              <li>Telepon: {COMPANY.phone}</li>
              <li>Email: {COMPANY.email}</li>
            </ul>
          </div>
        </div>

        {/* Divider and Copyright */}
        <div className="border-t border-[#C9A648]/10 mt-12 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[10px] tracking-wider text-[#F2EEE3]/40">
            &copy; {currentYear} KANE PROPERTY BALI. ALL RIGHTS RESERVED.
          </p>
        </div>
      </Reveal>
    </footer>
  );
}
