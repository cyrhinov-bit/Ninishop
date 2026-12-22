// Stripe webhook: the ONLY place where an order becomes paid.
// Signature verified with STRIPE_WEBHOOK_SECRET; each event is processed once.
// Events to enable in Stripe: checkout.session.completed,
// checkout.session.async_payment_succeeded, checkout.session.async_payment_failed,
// checkout.session.expired, charge.refunded.
import { env } from '../_shared/env.ts';
import { cryptoProvider, stripe, type Stripe } from '../_shared/stripe.ts';
import { db } from '../_shared/supabase.ts';
import { purchaseLabel } from '../_shared/labels.ts';

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void } | undefined;

const text = (status: number, body: string) => new Response(body, { status });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return text(405, 'Method not allowed');

  const signature = req.headers.get('stripe-signature');
  if (!signature) return text(400, 'Missing signature');

  const payload = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(
      payload,
      signature,
      env.stripeWebhookSecret(),
      undefined,
      cryptoProvider
    );
  } catch (err) {
    console.warn('[stripe-webhook] invalid signature', err instanceof Error ? err.message : err);
    return text(400, 'Invalid signature');
  }

  // ---- Deduplication -------------------------------------------------------
  const claim = await claimEvent(event);
  if (claim === 'done') return text(200, 'Already processed');
  if (claim === 'busy') return text(503, 'Event is being processed'); // Stripe retries later

  try {
    const handled = await handle(event);
    await db()
      .from('webhook_events')
      .update({ processing_status: handled ? 'processed' : 'ignored', processed_at: new Date().toISOString(), error: null })
      .eq('provider', 'stripe')
      .eq('external_event_id', event.id);
    return text(200, 'ok');
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[stripe-webhook] ${event.type} ${event.id} failed`, message);
    await db()
      .from('webhook_events')
      .update({ processing_status: 'failed', error: message.slice(0, 1000) })
      .eq('provider', 'stripe')
      .eq('external_event_id', event.id);
    return text(500, 'Processing failed'); // Stripe retries with backoff
  }
});

async function claimEvent(event: Stripe.Event): Promise<'go' | 'done' | 'busy'> {
  const { error } = await db().from('webhook_events').insert({
    provider: 'stripe',
    external_event_id: event.id,
    event_type: event.type,
  });
  if (!error) return 'go';

  const { data: existing } = await db()
    .from('webhook_events')
    .select('processing_status, attempts, created_at')
    .eq('provider', 'stripe')
    .eq('external_event_id', event.id)
    .maybeSingle();
  if (!existing) return 'busy';
  if (existing.processing_status === 'processed' || existing.processing_status === 'ignored') return 'done';

  // 'failed', or 'processing' left behind by a crashed run more than 5 minutes ago.
  const stale = Date.now() - new Date(existing.created_at).getTime() > 5 * 60_000;
  if (existing.processing_status === 'processing' && !stale) return 'busy';

  await db()
    .from('webhook_events')
    .update({ processing_status: 'processing', attempts: (existing.attempts ?? 1) + 1 })
    .eq('provider', 'stripe')
    .eq('external_event_id', event.id);
  return 'go';
}

async function orderIdFor(session: Stripe.Checkout.Session): Promise<string | null> {
  const fromMetadata = session.metadata?.order_id || session.client_reference_id;
  if (fromMetadata) return fromMetadata;
  const { data } = await db().from('orders').select('id').eq('stripe_checkout_session_id', session.id).maybeSingle();
  return data?.id ?? null;
}

async function handle(event: Stripe.Event): Promise<boolean> {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const session = event.data.object as Stripe.Checkout.Session;
      const orderId = await orderIdFor(session);
      if (!orderId) throw new Error(`No order for session ${session.id}`);

      if (session.payment_status !== 'paid') {
        // Delayed payment methods: wait for async_payment_succeeded / _failed.
        await db().from('orders').update({ payment_status: 'processing' }).eq('id', orderId).eq('payment_status', 'unpaid');
        await db().from('payments').update({ status: 'processing' }).eq('stripe_checkout_session_id', session.id);
        return true;
      }

      // Re-read the session from Stripe rather than trusting the payload alone.
      const fresh = await stripe().checkout.sessions.retrieve(session.id, { expand: ['payment_intent'] });
      if (fresh.payment_status !== 'paid') throw new Error(`Session ${session.id} is not paid according to Stripe`);
      const intent = fresh.payment_intent as Stripe.PaymentIntent | string | null;
      const intentId = typeof intent === 'string' ? intent : intent?.id ?? null;
      const methodType =
        typeof intent === 'object' && intent ? intent.payment_method_types?.[0] ?? null : fresh.payment_method_types?.[0] ?? null;

      const { data: shouldShip, error } = await db().rpc('record_order_payment', {
        p_order_id: orderId,
        p_session_id: fresh.id,
        p_payment_intent_id: intentId,
        p_amount_total: fresh.amount_total ?? 0,
        p_tax_cents: fresh.total_details?.amount_tax ?? 0,
        p_currency: fresh.currency ?? 'usd',
        p_payment_method_type: methodType,
      });
      if (error) throw new Error(error.message);

      if (shouldShip) {
        // Answer Stripe right away; buy the label in the background.
        const job = purchaseLabel(orderId, false).catch((err) =>
          console.error(`[stripe-webhook] label purchase crashed for ${orderId}`, err)
        );
        if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(job);
        else await job;
      }
      return true;
    }

    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired': {
      const session = event.data.object as Stripe.Checkout.Session;
      const orderId = await orderIdFor(session);
      if (!orderId) return false;
      const failed = event.type === 'checkout.session.async_payment_failed';
      const { error } = await db().rpc('release_unpaid_order', {
        p_order_id: orderId,
        p_payment_status: failed ? 'failed' : 'expired',
        p_comment: failed ? 'Payment failed' : 'Checkout session expired without payment',
      });
      if (error) throw new Error(error.message);
      return true;
    }

    case 'charge.refunded': {
      const charge = event.data.object as Stripe.Charge;
      const intentId = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id;
      if (!intentId) return false;

      const { data: payment } = await db()
        .from('payments')
        .select('id, order_id, amount_cents')
        .eq('stripe_payment_intent_id', intentId)
        .maybeSingle();
      if (!payment) return false;

      const refunded = charge.amount_refunded ?? 0;
      const status = refunded >= payment.amount_cents ? 'refunded' : refunded > 0 ? 'partially_refunded' : 'paid';
      await db().from('payments').update({ refunded_cents: refunded, status }).eq('id', payment.id);
      await db().from('orders').update({ payment_status: status, updated_at: new Date().toISOString() }).eq('id', payment.order_id);
      return true;
    }

    default:
      return false;
  }
}
