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
  | 'pending_payment'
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
  /** Customer account that placed the order; empty for guest checkout. */
  user_id?: string | null;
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
  order_type?: 'dish' | 'food_product' | null;
  payment_status: PaymentStatus;
  shipping_status: ShippingStatus;
  promo_code?: string | null;
  shipping_carrier?: string | null;
  shipping_service?: string | null;
  stripe_checkout_session_id?: string | null;
  stripe_payment_intent_id?: string | null;
  paid_at?: string | null;
  language_used: 'en' | 'fr';
  items: OrderItem[];
  created_at: string;
  updated_at: string;
}

export type PaymentStatus =
  | 'unpaid'
  | 'processing'
  | 'paid'
  | 'failed'
  | 'expired'
  | 'refunded'
  | 'partially_refunded';

export type ShippingStatus =
  | 'not_started'
  | 'purchasing'
  | 'label_created'
  | 'pre_transit'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'exception'
  | 'failed_delivery'
  | 'returned'
  | 'cancelled'
  | 'action_required'
  | 'needs_review';

export interface Refund {
  id: string;
  amount_cents: number;
  status: string;
  reason?: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  status: string;
  amount_cents: number;
  tax_cents: number;
  refunded_cents: number;
  currency: string;
  payment_method_type?: string | null;
  stripe_payment_intent_id?: string | null;
  paid_at?: string | null;
  created_at: string;
  refunds?: Refund[];
}

export interface TrackingEvent {
  id: string;
  status: string;
  substatus?: string | null;
  description?: string | null;
  location?: string | null;
  event_date?: string | null;
}

export interface Shipment {
  id: string;
  order_id: string;
  status: string;
  carrier?: string | null;
  service_name?: string | null;
  tracking_number?: string | null;
  tracking_url?: string | null;
  label_url?: string | null;
  cost_cents?: number | null;
  charged_cents?: number | null;
  currency: string;
  attempts: number;
  last_error?: string | null;
  eta?: string | null;
  purchased_at?: string | null;
  shipped_at?: string | null;
  delivered_at?: string | null;
  created_at: string;
  events?: TrackingEvent[];
}

export interface ShipmentWithOrder extends Shipment {
  order: Pick<
    Order,
    'id' | 'order_number' | 'customer_name' | 'customer_email' | 'shipping_address' | 'estimated_shipping_cents' | 'status'
  > | null;
}

export interface OrderHistoryEntry {
  id: string;
  previous_status?: string | null;
  new_status: string;
  comment?: string | null;
  created_at: string;
}

export interface OrderLogistics {
  payments: Payment[];
  shipment: Shipment | null;
  history: OrderHistoryEntry[];
}
