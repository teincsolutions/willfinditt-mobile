import type { CategoryFieldType } from "./enums";
import type { CategoryFormConfig } from "@/lib/categoryFormConfig";

export type FeaturedDisplayStyle = "chips" | "buttons" | "cards";

export interface FeaturedPriceBand {
  label: string;
  min?: number;
  max?: number;
}

// Core Category Types
export interface Category {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  icon?: string;
  parentId?: string;
  isActive?: boolean;
  sortOrder?: number;
  featuredPriceEnabled?: boolean;
  featuredPriceLabel?: string;
  featuredPriceDisplay?: FeaturedDisplayStyle;
  featuredPriceOrder?: number;
  featuredPriceBands?: FeaturedPriceBand[];
  formConfig?: CategoryFormConfig | null;
  effectiveFormConfig?: CategoryFormConfig | null;
  createdAt?: string;
  updatedAt?: string;
  parent?: Category;
  children?: Category[];
  fields?: CategoryField[];
  _count?: {
    ads: number;
  };
}

export interface Option {
  label: string;
  value: string;
  icon?: string;
}

export interface CategoryField {
  id: string;
  categoryId: string;
  name: string;
  label: string;
  type: CategoryFieldType;
  isRequired: boolean;
  options?: Option[]; // JSON field from Prisma
  // JSON field from Prisma
  validation?: any; // JSON field from Prisma
  sortOrder: number;
  showInFeaturedFilters?: boolean;
  featuredDisplay?: FeaturedDisplayStyle;
  featuredOrder?: number;
  parentFieldId?: string | null;
  parentOptionValue?: string | null;
  children?: CategoryField[];
  createdAt?: string;
  updatedAt?: string;
}

// Legacy Types (for backward compatibility)
export type Field = CategoryFieldType;
