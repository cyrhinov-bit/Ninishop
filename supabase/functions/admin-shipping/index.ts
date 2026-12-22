// Admin-only actions on payments and shipments. Every action checks the
// caller's role and is written to the order history.
//
// POST { action: 'test_connection' }
// POST { action: 'retry_label', orderId }
// POST { action: 'mark_label_not_purchased', orderId }   (after checking Shippo)
// POST { action: 'void_label', orderId }
// POST { action: 'refund_payment', orderId, amountCents?, reason? }
import { fail, handleOptions, HttpError, json, readJson, withErrors } from '../_shared/http.ts';
import { addOrderHistory, db, requireAdmin } from '../_shared/supabase.ts';
import { env, shippoMode, stripeMode } from '../_shared/env.ts';
import { isUuid, loadShippingSettings } from '../_shared/checkout.ts';
import { purchaseLabel } from '../_shared/labels.ts';
import { shippo, ShippoApiError, ShippoUnreachableError } from '../_shared/shippo.ts';
import { stripe } from '../_shared/stripe.ts';

interface Body {
  action?: string;
  orderId?: unknown;
  amountCents?: unknown;
  reason?: unknown;
}

Deno.serve((req) =>
  withErrors('admin-shipping', async () => {
    const preflight = handleOptions(req);
    if (preflight) return preflight;
    if (req.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED', 'Use POST');

    const admin = await requireAdmin(req);
    const body = await readJson<Body>(req);

    switch (body.action) {
      case 'test_connection':
        return json(200, await testConnection());
      case 'retry_label':
        return json(200, await purchaseLabel(requireOrderId(body), true, admin.id));
      case 'mark_label_not_purchased':
        return json(200, await markNotPurchased(requireOrderId(body), admin.id));
      case 'void_label':
        return json(200, await voidLabel(requireOrderId(body), admin.id));
      case 'refund_payment':
        return json(200, await refund(requireOrderId(body), body, admin.id));
      default:
        return fail(400, 'UNKNOWN_ACTION', 'Unknown action');
    }
  })
);

function requireOrderId(body: Body): string {
  if (!isUuid(body.orderId)) throw new HttpError(400, 'INVALID_ORDER', 'Invalid order id');
  return body.orderId;
}

async function testConnection() {
  const result: Record<string, unknown> = {};

  try {
    const key = env.stripeSecretKey();
    result.stripeMode = stripeMode(key);
    await stripe().balance.retrieve();
    result.stripe = { ok: true };
  } catch (err) {
    result.stripe = { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  try {
    result.shippoMode = shippoMode(env.shippoToken());
    const accounts = await shippo.listCarrierAccounts();
    result.shippo = {
      ok: true,
      carriers: (accounts.results ?? []).map((a) => ({ carrier: a.carrier, active: a.active, test: a.test ?? null })),
    };
  } catch (err) {
    result.shippo = {
      ok: false,
      error: err instanceof ShippoApiError ? `HTTP ${err.status}` : err instanceof Error ? err.message : String(err),
    };
  }

  try {
    await loadShippingSettings();
    const { count } = await db().from('shipping_boxes').select('id', { count: 'exact', head: true }).eq('is_active', true);
    result.settings = { ok: (count ?? 0) > 0, activeBoxes: count ?? 0 };
  } catch (err) {
    result.settings = { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  result.modesMatch = result.stripeMode === result.shippoMode;
  return result;
}

async function loadShipment(orderId: string) {
  const { data, error } = await db()
    .from('shipments')
    .select('id, status, shippo_transaction_id, tracking_number')
    .eq('order_id', orderId)
    .maybeSingle();
  if (error) throw new HttpError(500, 'DATABASE_ERROR', error.message);
  if (!data) throw new HttpError(404, 'NO_SHIPMENT', 'This order has no shipment');
  return data;
}

async function orderStatus(orderId: string): Promise<string> {
  const { data } = await db().from('orders').select('status').eq('id', orderId).maybeSingle();
  if (!data) throw new HttpError(404, 'NOT_FOUND', 'Order not found');
  return data.status;
}

/** After checking the Shippo dashboard: no label exists, allow a new purchase. */
async function markNotPurchased(orderId: string, adminId: string) {
  const shipment = await loadShipment(orderId);
  if (shipment.status !== 'needs_review') {
    throw new HttpError(409, 'INVALID_STATE', 'Only a shipment awaiting review can be reset');
  }
  await db().from('shipments').update({ status: 'failed', last_error: 'Reset by admin after review' }).eq('id', shipment.id);
  await db().from('orders').update({ shipping_status: 'action_required' }).eq('id', orderId);
  const status = await orderStatus(orderId);
  await addOrderHistory(orderId, status, status, 'Admin confirmed no label was purchased; purchase can be retried', adminId);
  return { ok: true };
}

async function voidLabel(orderId: string, adminId: string) {
  const shipment = await loadShipment(orderId);
  if (!shipment.shippo_transaction_id || !['label_created', 'pre_transit'].includes(shipment.status)) {
    throw new HttpError(409, 'INVALID_STATE', 'Only an unused label can be cancelled');
  }

  try {
    const refund = await shippo.refundLabel(shipment.shippo_transaction_id);
    if (refund.status === 'ERROR') {
      throw new HttpError(422, 'VOID_REFUSED', 'The carrier refused to cancel this label');
    }
    await db().from('shipments').update({ status: 'voided', last_error: null }).eq('id', shipment.id);
    await db().from('orders').update({ shipping_status: 'cancelled', tracking_number: null }).eq('id', orderId);
    const status = await orderStatus(orderId);
    await addOrderHistory(
      orderId,
      status,
      status,
      `Label ${shipment.tracking_number ?? ''} cancelled (Shippo refund ${refund.status})`,
      adminId
    );
    return { ok: true, refundStatus: refund.status };
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (err instanceof ShippoUnreachableError) {
      throw new HttpError(503, 'SHIPPING_UNAVAILABLE', 'Shippo is unreachable, try again later');
    }
    if (err instanceof ShippoApiError) {
      throw new HttpError(422, 'VOID_REFUSED', `Shippo refused the cancellation (HTTP ${err.status})`, err.body);
    }
    throw err;
  }
}

async function refund(orderId: string, body: Body, adminId: string) {
  const { data: payment, error } = await db()
    .from('payments')
    .select('id, stripe_payment_intent_id, amount_cents, refunded_cents, status')
    .eq('order_id', orderId)
    .in('status', ['paid', 'partially_refunded'])
    .maybeSingle();
  if (error) throw new HttpError(500, 'DATABASE_ERROR', error.message);
  if (!payment || !payment.stripe_payment_intent_id) {
    throw new HttpError(409, 'NOT_REFUNDABLE', 'This order has no refundable payment');
  }

  const remaining = payment.amount_cents - payment.refunded_cents;
  const amount = body.amountCents == null ? remaining : Number(body.amountCents);
  if (!Number.isInteger(amount) || amount <= 0 || amount > remaining) {
    throw new HttpError(400, 'INVALID_AMOUNT', `The refund must be between 1 and ${remaining} cents`);
  }
  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 300) : '';

  const stripeRefund = await stripe().refunds.create(
    {
      payment_intent: payment.stripe_payment_intent_id,
      amount,
      reason: 'requested_by_customer',
      metadata: { order_id: orderId, admin_id: adminId, note: reason },
    },
    // Same click twice = same refund.
    { idempotencyKey: `refund-${payment.id}-${payment.refunded_cents}-${amount}` }
  );

  const refunded = payment.refunded_cents + amount;
  const status = refunded >= payment.amount_cents ? 'refunded' : 'partially_refunded';

  await db().from('refunds').upsert(
    {
      payment_id: payment.id,
      stripe_refund_id: stripeRefund.id,
      amount_cents: amount,
      status: stripeRefund.status ?? 'pending',
      reason: reason || null,
      created_by: adminId,
    },
    { onConflict: 'stripe_refund_id', ignoreDuplicates: true }
  );
  await db().from('payments').update({ refunded_cents: refunded, status }).eq('id', payment.id);
  await db().from('orders').update({ payment_status: status }).eq('id', orderId);

  const orderState = await orderStatus(orderId);
  await addOrderHistory(
    orderId,
    orderState,
    orderState,
    `Refund of ${(amount / 100).toFixed(2)} USD issued via Stripe${reason ? `: ${reason}` : ''}`,
    adminId
  );
  return { ok: true, refundId: stripeRefund.id, status: stripeRefund.status, refundedCents: refunded };
}
