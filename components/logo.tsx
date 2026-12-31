import Image from "next/image";

/** Logo dan nama perusahaan untuk latar gelap: navbar, footer, dan panel admin. */
export default function Logo() {
  return (
    <span className="flex items-center gap-3 select-none">
      <span className="relative shrink-0 w-12 h-12 rounded-full overflow-hidden border border-[#C9A648]/30">
        <Image src="/logo.png" alt="" fill sizes="48px" className="object-cover object-center" />
      </span>
      <span className="flex flex-col">
        <span className="text-xl font-bold tracking-[0.25em] leading-none font-serif text-[#F2EEE3]">KANE</span>
        <span className="text-[9px] tracking-[0.3em] sm:tracking-[0.38em] font-medium mt-1.5 leading-none text-[#C9A648] whitespace-nowrap">
          PROPERTY BALI
        </span>
      </span>
    </span>
  );
}
