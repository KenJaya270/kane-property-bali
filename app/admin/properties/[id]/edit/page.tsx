"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useParams } from "next/navigation";
import PropertyForm from "@/components/admin/property-form";
import { fetchApi } from "@/utils/api";
import { AdminProperty } from "@/utils/property";

export default function EditProperty() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useQuery({
    queryKey: ["admin", "property", id],
    queryFn: () => fetchApi<AdminProperty>(`/admin/properties/${id}`),
    // Form menyalin data sekali di awal, jadi jangan mulai dari cache yang mungkin usang
    gcTime: 0,
  });

  if (error) return <p role="alert" className="py-20 text-center text-sm text-red-800">{error.message}</p>;
  if (!data) return <Loader2 className="h-8 w-8 text-[#C9A648] animate-spin mx-auto my-20" />;

  return <PropertyForm key={data.id} property={data} />;
}
