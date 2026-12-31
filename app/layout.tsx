import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { Toaster } from "sonner";
import Providers from "@/components/providers";
import "./globals.css";

const sansFont = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const serifFont = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || (vercelDomain ? `https://${vercelDomain}` : "http://localhost:3000");

export const metadata: Metadata = {
  // Alamat lengkap untuk foto pratinjau saat link dibagikan
  metadataBase: new URL(SITE_URL),
  title: "Kane Property Bali | Premium Real Estate Agency",
  description: "Eksplorasi properti premium, villa mewah, apartemen, dan tanah dijual/disewa di Bali dengan keindahan estetika tradisional Jepang minimalis.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${sansFont.variable} ${serifFont.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F2EEE3] text-[#1A1A1A] font-sans">
        <Providers>
          {children}
        </Providers>
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
