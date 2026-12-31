import type { AdminProperty, PropertyStatus, PropertyType } from "@/utils/property";

export interface AdminStats {
  total: number;
  drafts: number;
  featured: number;
  trashed: number;
  by_status: Partial<Record<PropertyStatus, number>>;
  by_type: Partial<Record<PropertyType, number>>;
  cities: string[];
  recent: AdminProperty[];
}
