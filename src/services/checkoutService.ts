import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';
import { CartItem } from '../context/CartContext';
import { CustomerInfo } from '../types/order';

/** A carrier offer returned by Shippo, stored server-side under `id`. */
export interface ShippingRateOption {
  id: string;
  carrier: 'usps' | 'ups' | 'fedex';
  carrier_name: string;
  service_name: string;
  amount_cents: number;
  currency: string;
  estimated_days: number | null;
  duration_terms: string | null;
  arrives_by: string | null;
  carrier_logo_url: string | null;
}

export interface ShippingQuote {
  quoteId: string;
  expiresAt: string;
  parcelCount: number;
  rates: ShippingRateOption[];
}

export interface CheckoutStatus {
  orderNumber: string;
  status: string;
  paymentStatus: 'unpaid' | 'processing' | 'paid' | 'failed' | 'expired' | 'refunded' | 'partially_refunded';
  shippingStatus: string;
  totalCents: number;
}

/** Error returned by an Edge Function, with the stable code it sent. */
export class CheckoutError extends Error {
  constructor(
    public code: string,
    message: string,
    public details?: { messages?: string[]; products?: string[]; fields?: string[] }
  ) {
    super(message);
  }
}

async function callFunction<T>(name: string, options: { method?: 'GET' | 'POST'; body?: unknown } = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, {
    method: options.method ?? 'POST',
    body: options.body as Record<string, unknown> | undefined,
  });

  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.json().catch(() => null);
      const info = payload?.error;
      throw new CheckoutError(info?.code ?? 'UNKNOWN', info?.message ?? error.message, info?.details);
    }
    throw new CheckoutError('NETWORK', error.message);
  }
  return data as T;
}

const toItems = (items: CartItem[]) =>
  items.map((item) => ({
    product_id: item.productId,
    variant_id: item.variantId ?? null,
    quantity: item.quantity,
  }));

const toAddress = (customer: CustomerInfo) => ({
  firstName: customer.firstName,
  lastName: customer.lastName,
  phone: customer.phone,
  email: customer.email ?? '',
  addressLine1: customer.addressLine1,
  addressLine2: customer.addressLine2 ?? '',
  city: customer.city,
  state: customer.state,
  zipCode: customer.zipCode,
  notes: customer.notes ?? '',
});

export const checkoutService = {
  /** Real carrier rates for this cart and address (UPS, USPS, FedEx via Shippo). */
  getShippingRates(items: CartItem[], customer: CustomerInfo, language: 'en' | 'fr') {
    return callFunction<ShippingQuote>('shipping-rates', {
      body: { items: toItems(items), address: toAddress(customer), language },
    });
  },

  /**
   * Creates the order on the server and returns the Stripe Checkout URL.
   * Prices, shipping and discounts are re-computed server-side.
   */
  createCheckout(
    items: CartItem[],
    customer: CustomerInfo,
    shippingRateId: string,
    promoCode: string | null,
    language: 'en' | 'fr'
  ) {
    return callFunction<{ url: string; orderNumber: string }>('checkout-create', {
      body: { items: toItems(items), customer: toAddress(customer), shippingRateId, promoCode, language },
    });
  },

  getCheckoutStatus(sessionId: string) {
    return callFunction<CheckoutStatus>(`checkout-status?session_id=${encodeURIComponent(sessionId)}`, {
      method: 'GET',
    });
  },
};

/** Customer-facing message for each error code sent by the checkout functions. */
export function checkoutErrorMessage(err: unknown, isFrench: boolean): string {
  const pick = (fr: string, en: string) => (isFrench ? fr : en);
  if (!(err instanceof CheckoutError)) {
    return pick('Une erreur est survenue. Réessayez.', 'Something went wrong. Please try again.');
  }
  const details = err.details?.messages?.length ? ` (${err.details.messages.join(' ')})` : '';

  switch (err.code) {
    case 'INVALID_ADDRESS':
      return pick(
        `Adresse invalide ou incomplète. Vérifiez la rue, la ville, l’État et le code postal.${details}`,
        `Invalid or incomplete address. Check the street, city, state and ZIP code.${details}`
      );
    case 'INVALID_EMAIL':
      return pick('Adresse e-mail invalide.', 'Invalid email address.');
    case 'MISSING_WEIGHT':
      return pick(
        `Les frais de livraison ne peuvent pas être calculés pour : ${err.details?.products?.join(', ')}. Contactez-nous ou retirez ces articles.`,
        `Shipping cannot be calculated for: ${err.details?.products?.join(', ')}. Please contact us or remove these items.`
      );
    case 'NO_RATES':
      return pick(
        `Aucun transporteur ne propose de livraison pour cette adresse.${details}`,
        `No carrier offers delivery to this address.${details}`
      );
    case 'ORDER_TOO_HEAVY':
      return pick(
        'Cette commande est trop volumineuse pour être expédiée en ligne. Contactez-nous.',
        'This order is too large to ship online. Please contact us.'
      );
    case 'SHIPPING_UNAVAILABLE':
      return pick(
        'Le service de livraison est momentanément indisponible. Réessayez dans quelques minutes.',
        'The shipping service is temporarily unavailable. Please try again in a few minutes.'
      );
    case 'SHIPPING_NOT_CONFIGURED':
    case 'NOT_CONFIGURED':
      return pick(
        'La commande en ligne n’est pas encore ouverte. Revenez bientôt.',
        'Online ordering is not open yet. Please come back soon.'
      );
    case 'RATE_EXPIRED':
    case 'QUOTE_MISMATCH':
      return pick(
        'Le tarif de livraison a expiré ou votre panier a changé. Nous avons recalculé les tarifs : vérifiez le prix puis confirmez.',
        'The shipping rate expired or your cart changed. Rates were recalculated: check the price, then confirm.'
      );
    case 'SHIPPING_REQUIRED':
      return pick('Choisissez un mode de livraison.', 'Please choose a shipping method.');
    case 'OUT_OF_STOCK':
    case 'PRODUCT_UNAVAILABLE':
      return pick(
        'Un article de votre panier n’est plus disponible en quantité suffisante. Retournez au panier pour le corriger.',
        'An item in your cart is no longer available in that quantity. Go back to your cart to update it.'
      );
    case 'PROMO_INVALID':
      return pick('Le code promo n’est plus valable pour cette commande.', 'The promo code is no longer valid for this order.');
    case 'PAYMENT_UNAVAILABLE':
      return pick(
        'Le paiement est momentanément indisponible. Aucun montant n’a été débité. Réessayez.',
        'Payment is temporarily unavailable. You have not been charged. Please try again.'
      );
    case 'NETWORK':
      return pick(
        'Connexion au serveur impossible. Vérifiez votre connexion.',
        'Unable to reach the server. Check your connection.'
      );
    default:
      return pick('Une erreur est survenue. Réessayez.', 'Something went wrong. Please try again.');
  }
}
