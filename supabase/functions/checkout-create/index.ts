// POST { items, customer, shippingRateId, promoCode, language }
//   -> creates the order (prices certified in PostgreSQL), reserves stock and
//      opens a Stripe Checkout session. Returns { url } to redirect to.
import { fail, handleOptions, HttpError, json, readJson, withErrors } from '../_shared/http.ts';
import { db, getRequestUser } from '../_shared/supabase.ts';
import { addressSignature, cartSignature, isUuid, parseAddress, parseItems } from '../_shared/checkout.ts';
import { env } from '../_shared/env.ts';
import { stripe, type Stripe } from '../_shared/stripe.ts';

interface CreatedOrder {
  id: string;
  order_number: string;
  subtotal_cents: number;
  discount_cents: number;
  estimated_shipping_cents: number;
  estimated_total_cents: number;
  customer_email: string;
  items: Array<{
    product_id: string | null;
    product_name_snapshot: string;
    variant_name_snapshot: string | null;
    image_url_snapshot: string | null;
    unit_price_cents: number;
    quantity: number;
  }>;
}

// Database errors raised by create_checkout_order, mapped to stable codes.
const ORDER_ERRORS: Array<[RegExp, string]> = [
  [/out of stock|insufficient stock/i, 'OUT_OF_STOCK'],
  [/no longer available/i, 'PRODUCT_UNAVAILABLE'],
  [/promotional|promo/i, 'PROMO_INVALID'],
  [/email/i, 'INVALID_EMAIL'],
  [/phone|address|zip|name/i, 'INVALID_ADDRESS'],
];

Deno.serve((req) =>
  withErrors('checkout-create', async () => {
    const preflight = handleOptions(req);
    if (preflight) return preflight;
    if (req.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED', 'Use POST');

    env.assertConsistentModes();

    const body = await readJson<{
      items?: unknown;
      customer?: unknown;
      shippingRateId?: unknown;
      promoCode?: unknown;
      language?: string;
    }>(req);
    const language = body.language === 'fr' ? 'fr' : 'en';
    const items = parseItems(body.items);
    const customer = parseAddress(body.customer);
    const promoCode = typeof body.promoCode === 'string' && body.promoCode.trim() ? body.promoCode.trim().slice(0, 50) : null;
    if (!isUuid(body.shippingRateId)) {
      throw new HttpError(400, 'SHIPPING_REQUIRED', 'Choose a shipping method');
    }

    // 1. The chosen rate must belong to a quote for this exact cart + address,
    //    and still be within its validity window.
    const { data: rate, error: rateError } = await db()
      .from('shipping_rates')
      .select('id, carrier_name, service_name, amount_cents, quote:shipping_quotes(cart_signature, address_signature, expires_at)')
      .eq('id', body.shippingRateId)
      .maybeSingle();
    if (rateError) throw new HttpError(500, 'DATABASE_ERROR', rateError.message);
    const quote = rate?.quote as unknown as { cart_signature: string; address_signature: string; expires_at: string } | null;
    if (!rate || !quote) throw new HttpError(409, 'RATE_EXPIRED', 'The shipping rate is no longer available');
    if (
      quote.cart_signature !== (await cartSignature(items)) ||
      quote.address_signature !== (await addressSignature(customer))
    ) {
      throw new HttpError(409, 'QUOTE_MISMATCH', 'The cart or address changed since the rates were calculated');
    }
    if (new Date(quote.expires_at).getTime() <= Date.now()) {
      throw new HttpError(409, 'RATE_EXPIRED', 'The shipping rate has expired');
    }

    // 2. Certified order creation + stock reservation.
    const user = await getRequestUser(req);
    const { data: created, error: orderError } = await db().rpc('create_checkout_order', {
      payload: {
        items,
        customer: {
          first_name: customer.firstName,
          last_name: customer.lastName,
          phone: customer.phone,
          email: customer.email,
          address_line1: customer.addressLine1,
          address_line2: customer.addressLine2,
          city: customer.city,
          state: customer.state,
          zip_code: customer.zipCode,
          country: 'United States',
          notes: customer.notes,
        },
        language,
        promo_code: promoCode,
        user_id: user?.id ?? null,
        shipping: {
          rate_id: rate.id,
          amount_cents: rate.amount_cents,
          carrier: rate.carrier_name,
          service: rate.service_name,
        },
      },
    });
    if (orderError) {
      const code = ORDER_ERRORS.find(([pattern]) => pattern.test(orderError.message))?.[1] ?? 'ORDER_INVALID';
      throw new HttpError(422, code, orderError.message);
    }
    const order = created as CreatedOrder;

    // 3. Stripe Checkout. Any failure releases the reserved stock.
    try {
      const session = await createSession(order, customer, rate, language, user?.id ?? null);

      const { error: updateError } = await db()
        .from('orders')
        .update({
          stripe_checkout_session_id: session.id,
          checkout_expires_at: new Date(session.expires_at * 1000).toISOString(),
        })
        .eq('id', order.id);
      if (updateError) throw new Error(updateError.message);

      const { error: paymentError } = await db().from('payments').insert({
        order_id: order.id,
        stripe_checkout_session_id: session.id,
        amount_cents: order.estimated_total_cents,
        currency: 'USD',
        status: 'pending',
      });
      if (paymentError) throw new Error(paymentError.message);

      if (!session.url) throw new Error('Stripe returned no checkout URL');
      return json(200, { url: session.url, orderNumber: order.order_number });
    } catch (err) {
      console.error('[checkout-create] Stripe session failed', err);
      await db().rpc('release_unpaid_order', {
        p_order_id: order.id,
        p_payment_status: 'failed',
        p_comment: 'Payment session could not be created',
      });
      throw new HttpError(502, 'PAYMENT_UNAVAILABLE', 'The payment service is temporarily unavailable');
    }
  })
);

async function createSession(
  order: CreatedOrder,
  customer: ReturnType<typeof parseAddress>,
  rate: { carrier_name: string; service_name: string; amount_cents: number },
  language: 'en' | 'fr',
  userId: string | null
): Promise<Stripe.Checkout.Session> {
  const address = {
    line1: customer.addressLine1,
    line2: customer.addressLine2 ?? undefined,
    city: customer.city,
    state: customer.state,
    postal_code: customer.zipCode,
    country: 'US',
  };
  const name = `${customer.firstName} ${customer.lastName}`.trim();

  // The shipping address on the Customer is what Stripe Tax uses.
  const stripeCustomer = await stripe().customers.create(
    {
      email: customer.email,
      name,
      phone: customer.phone,
      address,
      shipping: { name, phone: customer.phone, address },
      metadata: { order_id: order.id, order_number: order.order_number, user_id: userId ?? '' },
    },
    { idempotencyKey: `customer-${order.id}` }
  );

  let discounts: Stripe.Checkout.SessionCreateParams.Discount[] | undefined;
  if (order.discount_cents > 0) {
    const coupon = await stripe().coupons.create(
      {
        amount_off: order.discount_cents,
        currency: 'usd',
        duration: 'once',
        max_redemptions: 1,
        name: `Order ${order.order_number}`.slice(0, 40),
      },
      { idempotencyKey: `coupon-${order.id}` }
    );
    discounts = [{ coupon: coupon.id }];
  }

  const appUrl = env.appUrl();
  const session = await stripe().checkout.sessions.create(
    {
      mode: 'payment',
      customer: stripeCustomer.id,
      client_reference_id: order.id,
      locale: language,
      line_items: order.items.map((item) => ({
        quantity: item.quantity,
        price_data: {
          currency: 'usd',
          unit_amount: item.unit_price_cents,
          tax_behavior: 'exclusive',
          product_data: {
            name: item.variant_name_snapshot
              ? `${item.product_name_snapshot} (${item.variant_name_snapshot})`
              : item.product_name_snapshot,
            images: item.image_url_snapshot?.startsWith('https://') ? [item.image_url_snapshot] : undefined,
            metadata: { product_id: item.product_id ?? '' },
          },
        },
      })),
      discounts,
      shipping_options: [
        {
          shipping_rate_data: {
            type: 'fixed_amount',
            display_name: `${rate.carrier_name} ${rate.service_name}`.slice(0, 100),
            fixed_amount: { amount: rate.amount_cents, currency: 'usd' },
            tax_behavior: 'exclusive',
          },
        },
      ],
      automatic_tax: { enabled: true },
      metadata: { order_id: order.id, order_number: order.order_number },
      payment_intent_data: {
        metadata: { order_id: order.id, order_number: order.order_number },
      },
      // Minimum allowed by Stripe is 30 minutes.
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      success_url: `${appUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/checkout?payment=cancelled`,
    },
    { idempotencyKey: `session-${order.id}` }
  );

  // Defence in depth: Stripe must charge exactly the certified products amount.
  if (session.amount_subtotal !== order.subtotal_cents) {
    await stripe().checkout.sessions.expire(session.id).catch(() => undefined);
    throw new Error(`Stripe subtotal ${session.amount_subtotal} differs from order subtotal ${order.subtotal_cents}`);
  }
  return session;
}
