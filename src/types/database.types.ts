export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      store_settings: {
        Row: {
          id: string
          store_name: string
          whatsapp_number: string
          whatsapp_country_code: string
          whatsapp_dish_number: string
          whatsapp_dish_country_code: string
          whatsapp_food_product_number: string
          whatsapp_food_product_country_code: string
          whatsapp_intro_en: string
          whatsapp_intro_fr: string
          enable_whatsapp_orders: boolean
          default_currency: string
          carousel_autoplay: boolean
          carousel_interval_ms: number
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['store_settings']['Row']>
        Update: Partial<Database['public']['Tables']['store_settings']['Row']>
      }
      store_announcements: {
        Row: {
          section: 'dish' | 'food_product'
          is_enabled: boolean
          message_en: string
          message_fr: string
          cta_label_en: string
          cta_label_fr: string
          cta_url: string
          start_at: string | null
          end_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['store_announcements']['Row']>
        Update: Partial<Database['public']['Tables']['store_announcements']['Row']>
      }
      categories: {
        Row: {
          id: string
          slug: string
          name_en: string
          name_fr: string
          description_en: string | null
          description_fr: string | null
          image_url: string | null
          display_order: number
          is_active: boolean
          parent_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['categories']['Row']>
        Update: Partial<Database['public']['Tables']['categories']['Row']>
      }
      products: {
        Row: {
          id: string
          slug: string
          sku: string
          product_type: 'dish' | 'food_product'
          name_en: string
          name_fr: string
          short_desc_en: string | null
          short_desc_fr: string | null
          desc_en: string | null
          desc_fr: string | null
          base_price_cents: number
          compare_at_price_cents: number | null
          is_featured: boolean
          is_published: boolean
          category_id: string | null
          stock_quantity: number
          track_inventory: boolean
          is_in_stock: boolean
          low_stock_threshold: number
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['products']['Row']>
        Update: Partial<Database['public']['Tables']['products']['Row']>
      }
      product_images: {
        Row: {
          id: string
          product_id: string
          image_url: string
          alt_text_en: string | null
          alt_text_fr: string | null
          display_order: number
          is_primary: boolean
          created_at: string
        }
        Insert: Partial<Database['public']['Tables']['product_images']['Row']>
        Update: Partial<Database['public']['Tables']['product_images']['Row']>
      }
      product_variants: {
        Row: {
          id: string
          product_id: string
          sku: string
          option_type: string
          option_value_en: string
          option_value_fr: string
          price_override_cents: number | null
          stock_quantity: number
          image_url: string | null
          is_active: boolean
          created_at: string
        }
        Insert: Partial<Database['public']['Tables']['product_variants']['Row']>
        Update: Partial<Database['public']['Tables']['product_variants']['Row']>
      }
      hero_slides: {
        Row: {
          id: string
          title_en: string | null
          title_fr: string | null
          subtitle_en: string | null
          subtitle_fr: string | null
          image_url: string
          mobile_image_url: string | null
          button_text_en: string | null
          button_text_fr: string | null
          button_url: string | null
          link_type: string | null
          display_order: number
          start_at: string | null
          end_at: string | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['hero_slides']['Row']>
        Update: Partial<Database['public']['Tables']['hero_slides']['Row']>
      }
      orders: {
        Row: {
          id: string
          order_number: string
          customer_id: string | null
          customer_name: string
          customer_email: string | null
          customer_phone: string
          shipping_address: Json
          subtotal_cents: number
          discount_cents: number
          estimated_shipping_cents: number
          estimated_tax_cents: number
          estimated_total_cents: number
          currency: string
          status: 'pending_confirmation' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled'
          notes_internal: string | null
          notes_customer: string | null
          tracking_carrier: string | null
          tracking_number: string | null
          whatsapp_number_used: string
          order_type: 'dish' | 'food_product' | null
          whatsapp_opened_at: string | null
          language_used: string
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['orders']['Row']>
        Update: Partial<Database['public']['Tables']['orders']['Row']>
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          product_id: string | null
          variant_id: string | null
          product_name_snapshot: string
          variant_name_snapshot: string | null
          sku_snapshot: string
          image_url_snapshot: string | null
          unit_price_cents: number
          quantity: number
          total_price_cents: number
          created_at: string
        }
        Insert: Partial<Database['public']['Tables']['order_items']['Row']>
        Update: Partial<Database['public']['Tables']['order_items']['Row']>
      }
    }
  }
}
