// Label purchase and tracking updates, shared by the Stripe webhook,
// the Shippo webhook and the admin actions.
import { HttpError, sha256 } from './http.ts';
import { addOrderHistory, db } from './supabase.ts';
import { loadShippingSettings, originAddress } from './checkout.ts';
import {
  carrierKey,
  messagesText,
  shippo,
  ShippoApiError,
  ShippoUnreachableError,
  type ShippoAddressInput,
  type ShippoParcel,
  type ShippoRate,
  type ShippoTrack,
  type ShippoTrackingStatus,
} from './shippo.ts';

export type PurchaseOutcome =
  | { status: 'purchased'; trackingNumber: string }
  | { status: 'skipped'; reason: string }
  | { status: 'failed'; reason: string }
  | { status: 'needs_review'; reason: string };

interface OrderRow {
  id: string;
  order_number: string;
  status: string;
  shipping_rate_id: string | null;
  estimated_shipping_cents: number;
}

interface RateRow {
  shippo_rate_id: string;
  carrier: string;
  carrier_name: string;
  service_name: string;
  servicelevel_token: string;
  amount_cents: number;
  created_at: string;
  quote: { address_to: ShippoAddressInput; parcels: ShippoParcel[]; created_at: string };
}

const toCents = (amount: string) => Math.round(parseFloat(amount) * 100);

async function setShipment(shipmentId: string, patch: Record<string, unknown>) {
  const { error } = await db().from('shipments').update(patch).eq('id', shipmentId);
  if (error) console.error('Unable to update shipment', shipmentId, error.message);
}

async function setOrder(orderId: string, patch: Record<string, unknown>) {
  const { error } = await db().from('orders').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', orderId);
  if (error) console.error('Unable to update order', orderId, error.message);
}

/**
 * Re-quotes the same parcels to the same address and returns the rate of the
 * same carrier service, used when the original rate can no longer be bought.
 */
async function requoteSameService(rate: RateRow): Promise<ShippoRate | null> {
  const settings = await loadShippingSettings();
  const shipment = await shippo.createShipment(originAddress(settings), rate.quote.address_to, rate.quote.parcels);
  return (
    shipment.rates.find(
      (r) =>
        carrierKey(r.provider) === rate.carrier &&
        r.servicelevel?.token === rate.servicelevel_token &&
        r.currency?.toUpperCase() === 'USD'
    ) ?? null
  );
}

/**
 * Buys the label of a paid order, at most once.
 *
 * - claim_shipment_purchase is the lock: a second caller gets NULL and stops.
 * - Shippo said "no" (HTTP 4xx or ERROR): nothing was bought -> 'failed',
 *   the admin may retry.
 * - No answer (timeout, 5xx): the label may or may not exist -> 'needs_review',
 *   never retried automatically, to avoid paying for two labels.
 */
export async function purchaseLabel(orderId: string, allowRetry: boolean, actorId: string | null = null): Promise<PurchaseOutcome> {
  const { data: shipmentId, error: claimError } = await db().rpc('claim_shipment_purchase', {
    p_order_id: orderId,
    p_allow_retry: allowRetry,
  });
  if (claimError) throw new HttpError(500, 'DATABASE_ERROR', claimError.message);
  if (!shipmentId) return { status: 'skipped', reason: 'Label already bought, in progress, or order not payable' };

  const currentStatus = async () => {
    const { data } = await db().from('orders').select('status').eq('id', orderId).maybeSingle();
    return (data?.status as string | undefined) ?? 'confirmed';
  };

  const fail = async (reason: string): Promise<PurchaseOutcome> => {
    console.error(`[labels] purchase failed for order ${orderId}: ${reason}`);
    await setShipment(shipmentId, { status: 'failed', last_error: reason });
    await setOrder(orderId, { shipping_status: 'action_required' });
    const status = await currentStatus();
    await addOrderHistory(orderId, status, status, `Label purchase failed: ${reason}`, actorId);
    return { status: 'failed', reason };
  };

  const review = async (reason: string): Promise<PurchaseOutcome> => {
    console.error(`[labels] purchase outcome unknown for order ${orderId}: ${reason}`);
    await setShipment(shipmentId, { status: 'needs_review', last_error: reason });
    await setOrder(orderId, { shipping_status: 'needs_review' });
    const status = await currentStatus();
    await addOrderHistory(
      orderId,
      status,
      status,
      `Label purchase outcome unknown (${reason}). Check the Shippo dashboard before retrying.`,
      actorId
    );
    return { status: 'needs_review', reason };
  };

  const { data: order, error: orderError } = await db()
    .from('orders')
    .select('id, order_number, status, shipping_rate_id, estimated_shipping_cents')
    .eq('id', orderId)
    .single<OrderRow>();
  if (orderError || !order) return fail('Order not found');
  if (!order.shipping_rate_id) return fail('The order has no selected shipping rate');

  const { data: rate, error: rateError } = await db()
    .from('shipping_rates')
    .select(
      'shippo_rate_id, carrier, carrier_name, service_name, servicelevel_token, amount_cents, created_at, quote:shipping_quotes(address_to, parcels, created_at)'
    )
    .eq('id', order.shipping_rate_id)
    .single<RateRow>();
  if (rateError || !rate) return fail('The selected shipping rate was not found');

  let settings;
  try {
    settings = await loadShippingSettings();
  } catch (err) {
    return fail(err instanceof Error ? err.message : 'Shipping settings unavailable');
  }

  // Try the rate the customer paid for; if Shippo refuses it (e.g. expired),
  // re-quote the same service once.
  let rateToBuy = { id: rate.shippo_rate_id, amountCents: rate.amount_cents };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const transaction = await shippo.purchaseLabel(rateToBuy.id, settings.label_file_type, order.order_number);

      if (transaction.status === 'SUCCESS' && transaction.tracking_number) {
        const now = new Date().toISOString();
        await setShipment(shipmentId, {
          status: 'label_created',
          carrier: rate.carrier,
          service_name: rate.service_name,
          shippo_rate_id: rateToBuy.id,
          shippo_transaction_id: transaction.object_id,
          tracking_number: transaction.tracking_number,
          tracking_url: transaction.tracking_url_provider ?? null,
          label_url: transaction.label_url ?? null,
          cost_cents: rateToBuy.amountCents,
          charged_cents: order.estimated_shipping_cents,
          eta: transaction.eta ?? null,
          purchased_at: now,
          last_error: null,
        });
        await setOrder(orderId, {
          shipping_status: 'label_created',
          tracking_carrier: rate.carrier_name,
          tracking_number: transaction.tracking_number,
          status: order.status === 'confirmed' ? 'processing' : order.status,
        });
        await addOrderHistory(
          orderId,
          order.status,
          order.status === 'confirmed' ? 'processing' : order.status,
          `Label purchased: ${rate.carrier_name} ${rate.service_name}, tracking ${transaction.tracking_number}` +
            (rateToBuy.amountCents !== rate.amount_cents
              ? ` (label cost ${rateToBuy.amountCents} cents vs ${rate.amount_cents} quoted)`
              : ''),
          actorId
        );
        return { status: 'purchased', trackingNumber: transaction.tracking_number };
      }

      if (transaction.status === 'QUEUED' || transaction.status === 'WAITING') {
        await setShipment(shipmentId, { shippo_transaction_id: transaction.object_id });
        return review(`Shippo transaction ${transaction.object_id} is ${transaction.status}`);
      }

      // ERROR: nothing was bought. Re-quote once, then give up.
      const reason = messagesText(transaction.messages) || `Shippo transaction status ${transaction.status}`;
      if (attempt === 0) {
        const fresh = await requoteSameService(rate);
        if (fresh) {
          rateToBuy = { id: fresh.object_id, amountCents: toCents(fresh.amount) };
          continue;
        }
      }
      return fail(reason);
    } catch (err) {
      if (err instanceof ShippoUnreachableError) return review(err.message);
      if (err instanceof ShippoApiError) {
        if (attempt === 0) {
          try {
            const fresh = await requoteSameService(rate);
            if (fresh) {
              rateToBuy = { id: fresh.object_id, amountCents: toCents(fresh.amount) };
              continue;
            }
          } catch (requoteError) {
            if (requoteError instanceof ShippoUnreachableError) return fail('Shippo unreachable while re-quoting');
          }
        }
        return fail(`Shippo refused the label (HTTP ${err.status}): ${JSON.stringify(err.body).slice(0, 500)}`);
      }
      return fail(err instanceof Error ? err.message : String(err));
    }
  }
  return fail('The carrier service is no longer available for this shipment');
}

// ---------------------------------------------------------------------------
// Tracking
// ---------------------------------------------------------------------------

type ShipmentStatus =
  | 'pre_transit'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'exception'
  | 'failed_delivery'
  | 'returned';

/** Maps Shippo's tracking status (+ substatus) to the store's statuses. */
export function mapTrackingStatus(status: ShippoTrackingStatus | null | undefined): ShipmentStatus | null {
  if (!status) return null;
  const sub = status.substatus?.code?.toLowerCase() ?? '';
  switch (status.status) {
    case 'PRE_TRANSIT':
      return 'pre_transit';
    case 'TRANSIT':
      return sub === 'out_for_delivery' ? 'out_for_delivery' : 'in_transit';
    case 'DELIVERED':
      return 'delivered';
    case 'RETURNED':
      return 'returned';
    case 'FAILURE':
      return sub === 'delivery_attempted' || sub === 'package_undeliverable' ? 'failed_delivery' : 'exception';
    default:
      return null;
  }
}

const locationText = (status: ShippoTrackingStatus) =>
  [status.location?.city, status.location?.state, status.location?.zip, status.location?.country]
    .filter(Boolean)
    .join(', ') || null;

/** Stores the tracking history of a shipment and updates shipment + order statuses. */
export async function applyTracking(shipmentId: string, track: ShippoTrack): Promise<void> {
  const history = [...(track.tracking_history ?? [])];
  if (track.tracking_status) history.push(track.tracking_status);

  const rows = await Promise.all(
    history.map(async (event) => ({
      shipment_id: shipmentId,
      event_key: await sha256(`${event.status}|${event.status_date ?? ''}|${event.status_details ?? ''}`),
      status: event.status,
      substatus: event.substatus?.code ?? null,
      description: event.status_details ?? event.substatus?.text ?? null,
      location: locationText(event),
      event_date: event.status_date ?? null,
    }))
  );
  if (rows.length > 0) {
    const { error } = await db()
      .from('tracking_events')
      .upsert(rows, { onConflict: 'shipment_id,event_key', ignoreDuplicates: true });
    if (error) throw new HttpError(500, 'DATABASE_ERROR', error.message);
  }

  const mapped = mapTrackingStatus(track.tracking_status);
  if (!mapped) return;

  const { data: shipment } = await db()
    .from('shipments')
    .select('id, order_id, status, shipped_at, delivered_at')
    .eq('id', shipmentId)
    .single();
  if (!shipment || shipment.status === 'voided') return;

  const eventDate = track.tracking_status?.status_date ?? new Date().toISOString();
  const patch: Record<string, unknown> = { status: mapped, eta: track.eta ?? null };
  if (!shipment.shipped_at && ['in_transit', 'out_for_delivery', 'delivered'].includes(mapped)) {
    patch.shipped_at = eventDate;
  }
  if (mapped === 'delivered' && !shipment.delivered_at) patch.delivered_at = eventDate;
  await setShipment(shipmentId, patch);

  const { data: order } = await db().from('orders').select('id, status').eq('id', shipment.order_id).single();
  if (!order) return;

  let newOrderStatus = order.status as string;
  if (mapped === 'delivered') newOrderStatus = 'delivered';
  else if (['in_transit', 'out_for_delivery'].includes(mapped) && ['confirmed', 'processing'].includes(order.status)) {
    newOrderStatus = 'shipped';
  }

  await setOrder(order.id, { shipping_status: mapped, status: newOrderStatus });
  if (newOrderStatus !== order.status) {
    await addOrderHistory(order.id, order.status, newOrderStatus, `Carrier update: ${track.tracking_status?.status}`);
  }
}
