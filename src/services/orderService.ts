import { supabase } from './supabaseClient';
import { Order, CustomerInfo, OrderStatus } from '../types/order';
import { CartItem } from '../context/CartContext';

const toPayload = (cartItems: CartItem[], customer: CustomerInfo, language: 'en' | 'fr', promoCode?: string | null) => ({
  items: cartItems.map((item) => ({
    product_id: item.productId,
    variant_id: item.variantId ?? null,
    quantity: item.quantity,
  })),
  customer: {
    first_name: customer.firstName,
    last_name: customer.lastName,
    phone: customer.phone,
    email: customer.email ?? null,
    address_line1: customer.addressLine1,
    address_line2: customer.addressLine2 ?? null,
    city: customer.city,
    state: customer.state,
    zip_code: customer.zipCode,
    country: customer.country || 'United States',
    notes: customer.notes ?? null,
  },
  language,
  promo_code: promoCode ?? null,
});

export const orderService = {
  /**
   * Creates an order through the atomic server-side RPC.
   * The browser never supplies prices, totals or discounts: only product ids,
   * variant ids and quantities are transmitted. Prices, stock and promotion
   * discounts are certified inside PostgreSQL.
   */
  async createOrders(
    cartItems: CartItem[],
    customer: CustomerInfo,
    language: 'en' | 'fr' = 'en',
    promoCode?: string | null
  ): Promise<Order[]> {
    if (!cartItems || cartItems.length === 0) {
      throw new Error('Cart cannot be empty when creating an order');
    }

    const { data, error } = await supabase.rpc('create_public_orders_by_section', {
      payload: toPayload(cartItems, customer, language, promoCode),
    });

    if (error) {
      throw new Error(error.message || 'Unable to register the order. Please try again.');
    }

    const response = data as unknown as { orders?: Order[] } | null;
    if (
      !response ||
      !Array.isArray(response.orders) ||
      response.orders.length === 0 ||
      response.orders.length > 2
    ) {
      throw new Error('The order was not confirmed by the server. Please try again.');
    }

    return response.orders;
  },

  /**
   * Fetches all orders for admin management.
   */
  async getAllOrders(): Promise<Order[]> {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          items:order_items(*)
        `)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Unable to load orders', error.message);
        return [];
      }

      return (data ?? []) as unknown as Order[];
    } catch (err) {
      console.error('Unable to load orders', err);
      return [];
    }
  },

  /**
   * Fetches a single order by UUID or by human-readable order number.
   * Performs an efficient direct single-row query instead of dumping all orders.
   */
  async getOrderById(id: string): Promise<Order | null> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
    const query = supabase
      .from('orders')
      .select(`
        *,
        items:order_items(*)
      `);

    const { data, error } = isUuid
      ? await query.eq('id', id).maybeSingle()
      : await query.eq('order_number', id).maybeSingle();

    if (error) {
      console.error('Unable to load order', error.message);
      return null;
    }
    return data as unknown as Order | null;
  },

  /**
   * Updates an order status through the admin-only RPC, which also writes the
   * status history and restores stock when an order is cancelled.
   */
  async updateOrderStatus(
    orderId: string,
    newStatus: OrderStatus,
    carrier?: string,
    trackingNumber?: string,
    comment?: string
  ): Promise<boolean> {
    const { error } = await supabase.rpc('update_order_status', {
      p_order_id: orderId,
      p_new_status: newStatus,
      p_carrier: carrier ?? null,
      p_tracking: trackingNumber ?? null,
      p_comment: comment ?? null,
    });

    if (error) {
      throw new Error(error.message || 'Unable to update the order status.');
    }

    return true;
  },

  /**
   * Records that the customer clicked the WhatsApp link.
   * Wa.me opening is a client-side event and is not proof that the message
   * was actually sent; this timestamp is therefore informational only.
   */
  async markWhatsAppOpened(orderId: string): Promise<void> {
    const { error } = await supabase.rpc('mark_order_whatsapp_opened', {
      p_order_id: orderId,
    });
    if (error) console.error('Unable to record WhatsApp opening', error.message);
  },
};
