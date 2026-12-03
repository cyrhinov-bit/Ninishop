export interface CustomerInfo {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  notes?: string;
}

export type OrderStatus = 
  | 'pending_confirmation' 
  | 'confirmed' 
  | 'processing' 
  | 'shipped' 
  | 'delivered' 
  | 'cancelled';

export interface OrderItem {
  id: string;
  order_id: string;
  product_id?: string;
  variant_id?: string;
  product_name_snapshot: string;
  variant_name_snapshot?: string;
  sku_snapshot: string;
  image_url_snapshot?: string;
  unit_price_cents: number;
  quantity: number;
  total_price_cents: number;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id?: string;
  customer_name: string;
  customer_email?: string;
  customer_phone: string;
  shipping_address: CustomerInfo;
  subtotal_cents: number;
  discount_cents: number;
  estimated_shipping_cents: number;
  estimated_tax_cents: number;
  estimated_total_cents: number;
  currency: string;
  status: OrderStatus;
  notes_internal?: string;
  notes_customer?: string;
  tracking_carrier?: string;
  tracking_number?: string;
  whatsapp_number_used: string;
  order_type?: 'dish' | 'food_product' | null;
  whatsapp_opened_at?: string;
  language_used: 'en' | 'fr';
  items: OrderItem[];
  created_at: string;
  updated_at: string;
}
