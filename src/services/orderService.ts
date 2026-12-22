import { supabase } from './supabaseClient';
import {
  Order,
  OrderHistoryEntry,
  OrderLogistics,
  OrderStatus,
  Payment,
  Shipment,
  ShipmentWithOrder,
  TrackingEvent,
} from '../types/order';

export const orderService = {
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

  /** Admin / customer: payment, shipment and tracking history of an order (RLS applies). */
  async getOrderLogistics(orderId: string): Promise<OrderLogistics> {
    const [payments, shipment, history] = await Promise.all([
      supabase
        .from('payments')
        .select('id, status, amount_cents, tax_cents, refunded_cents, currency, payment_method_type, stripe_payment_intent_id, paid_at, created_at, refunds(id, amount_cents, status, reason, created_at)')
        .eq('order_id', orderId)
        .order('created_at', { ascending: false }),
      supabase
        .from('shipments')
        .select('*, events:tracking_events(id, status, substatus, description, location, event_date)')
        .eq('order_id', orderId)
        .maybeSingle(),
      supabase
        .from('order_status_history')
        .select('id, previous_status, new_status, comment, created_at')
        .eq('order_id', orderId)
        .order('created_at', { ascending: false }),
    ]);

    const shipmentRow = shipment.data as (Shipment & { events?: TrackingEvent[] }) | null;
    if (shipmentRow?.events) {
      shipmentRow.events.sort(
        (a, b) => new Date(b.event_date ?? 0).getTime() - new Date(a.event_date ?? 0).getTime()
      );
    }

    return {
      payments: (payments.data ?? []) as unknown as Payment[],
      shipment: shipmentRow,
      history: (history.data ?? []) as OrderHistoryEntry[],
    };
  },

  /** Admin: all shipments with their order, for the shipping dashboard. */
  async getAllShipments(): Promise<ShipmentWithOrder[]> {
    const { data, error } = await supabase
      .from('shipments')
      .select('*, order:orders(id, order_number, customer_name, customer_email, shipping_address, estimated_shipping_cents, status)')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as ShipmentWithOrder[];
  },
};
