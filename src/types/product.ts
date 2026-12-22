export interface Category {
  id: string;
  slug: string;
  name_en: string;
  name_fr: string;
  description_en?: string;
  description_fr?: string;
  image_url?: string;
  display_order: number;
  is_active: boolean;
  item_count?: number;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  sku: string;
  option_type: string; // 'Size', 'Color', etc.
  option_value_en: string;
  option_value_fr: string;
  price_override_cents?: number;
  stock_quantity: number;
  /** Optional shipping weight override, in the product's weight_unit. */
  weight?: number | null;
  image_url?: string;
  is_active: boolean;
}

export type WeightUnit = 'lb' | 'oz' | 'kg' | 'g';

export interface ProductImage {
  id: string;
  product_id: string;
  image_url: string;
  alt_text_en?: string;
  alt_text_fr?: string;
  display_order: number;
  is_primary: boolean;
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  product_type: 'dish' | 'food_product';
  name_en: string;
  name_fr: string;
  short_desc_en?: string;
  short_desc_fr?: string;
  desc_en?: string;
  desc_fr?: string;
  base_price_cents: number;
  compare_at_price_cents?: number;
  is_featured: boolean;
  is_published: boolean;
  category_id?: string;
  category?: Category;
  stock_quantity: number;
  track_inventory: boolean;
  is_in_stock: boolean;
  low_stock_threshold: number;
  /** Shipping weight of one unit (required to quote shipping). */
  weight?: number | null;
  weight_unit?: WeightUnit;
  images: ProductImage[];
  variants: ProductVariant[];
  created_at: string;
}

export interface HeroSlide {
  id: string;
  title_en?: string;
  title_fr?: string;
  subtitle_en?: string;
  subtitle_fr?: string;
  image_url: string;
  mobile_image_url?: string;
  button_text_en?: string;
  button_text_fr?: string;
  button_url?: string;
  link_type: 'internal' | 'external';
  display_order: number;
  is_active: boolean;
  start_at?: string;
  end_at?: string;
  /** Client-side origin. Product slides use a contained image instead of a full-bleed banner. */
  source?: 'manual' | 'product';
}
