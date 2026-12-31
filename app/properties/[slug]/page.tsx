import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import PropertyDetail from "@/components/property-detail";
import { findPublic } from "@/lib/properties";
import { formatPrice } from "@/utils/property";

type Props = { params: Promise<{ slug: string }> };

// cache: metadata dan halaman cukup membaca database sekali
const getProperty = cache(async (slug: string) => (await findPublic(slug)) ?? notFound());

// Judul & foto yang muncul saat link properti dibagikan di WhatsApp / media sosial
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const property = await getProperty((await params).slug);

  const title = `${property.name} | Kane Property Bali`;
  const description = `${formatPrice(property.price, property.price_unit)} · ${property.city}, Bali. ${property.description.slice(0, 140)}`;

  return {
    title,
    description,
    openGraph: { title, description, images: property.cover_image ? [property.cover_image] : undefined },
  };
}

export default async function PropertyPage({ params }: Props) {
  const { slug } = await params;
  return <PropertyDetail key={slug} slug={slug} initialData={await getProperty(slug)} />;
}
