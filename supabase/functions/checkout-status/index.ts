// GET ?session_id=cs_... -> payment status of the order, for the return page.
// The session id is an unguessable value only known to the payer.
import { fail, handleOptions, json, withErrors } from '../_shared/http.ts';
import { db } from '../_shared/supabase.ts';
import { stripe } from '../_shared/stripe.ts';

Deno.serve((req) =>
  withErrors('checkout-status', async () => {
    const preflight = handleOptions(req);
    if (preflight) return preflight;

    const sessionId = new URL(req.url).searchParams.get('session_id') ?? '';
    if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
      return fail(400, 'INVALID_SESSION', 'Invalid checkout session');
    }

    const { data: order, error } = await db()
      .from('orders')
      .select('order_number, status, payment_status, shipping_status, estimated_total_cents')
      .eq('stripe_checkout_session_id', sessionId)
      .maybeSingle();
    if (error) return fail(500, 'DATABASE_ERROR', error.message);
    if (!order) return fail(404, 'NOT_FOUND', 'Order not found');

    let paymentStatus = order.payment_status as string;
    // The webhook may arrive a few seconds after the redirect.
    if (paymentStatus === 'unpaid') {
      const session = await stripe().checkout.sessions.retrieve(sessionId);
      if (session.payment_status === 'paid' || session.status === 'complete') paymentStatus = 'processing';
    }

    return json(200, {
      orderNumber: order.order_number,
      status: order.status,
      paymentStatus,
      shippingStatus: order.shipping_status,
      totalCents: order.estimated_total_cents,
    });
  })
);
