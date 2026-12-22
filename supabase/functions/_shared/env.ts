import { HttpError } from './http.ts';

function required(name: string): string {
  const value = Deno.env.get(name)?.trim();
  if (!value) {
    throw new HttpError(503, 'NOT_CONFIGURED', `Missing server secret ${name}`);
  }
  return value;
}

export type Mode = 'test' | 'live';

/** Stripe mode follows the secret key prefix (sk_test_ / sk_live_, rk_*). */
export function stripeMode(key: string): Mode {
  return /^(sk|rk)_live_/.test(key) ? 'live' : 'test';
}

export function shippoMode(token: string): Mode {
  return token.startsWith('shippo_live_') ? 'live' : 'test';
}

export const env = {
  supabaseUrl: () => required('SUPABASE_URL'),
  supabaseAnonKey: () => required('SUPABASE_ANON_KEY'),
  serviceRoleKey: () => required('SUPABASE_SERVICE_ROLE_KEY'),
  stripeSecretKey: () => required('STRIPE_SECRET_KEY'),
  stripeWebhookSecret: () => required('STRIPE_WEBHOOK_SECRET'),
  shippoWebhookToken: () => required('SHIPPO_WEBHOOK_TOKEN'),
  appUrl: () => required('APP_URL').replace(/\/+$/, ''),

  /**
   * Shippo token, checked against SHIPPO_MODE so a live token is never used by
   * mistake while testing (and the reverse).
   */
  shippoToken: () => {
    const token = required('SHIPPO_API_TOKEN');
    const declared = (Deno.env.get('SHIPPO_MODE') ?? 'sandbox').trim().toLowerCase();
    const expected: Mode = declared === 'production' || declared === 'live' ? 'live' : 'test';
    if (shippoMode(token) !== expected) {
      throw new HttpError(
        503,
        'NOT_CONFIGURED',
        `SHIPPO_MODE is "${declared}" but SHIPPO_API_TOKEN is a ${shippoMode(token)} token`
      );
    }
    return token;
  },

  /** Refuses to mix a live payment key with a test label token, and vice versa. */
  assertConsistentModes: () => {
    const payments = stripeMode(env.stripeSecretKey());
    const shipping = shippoMode(env.shippoToken());
    if (payments !== shipping) {
      throw new HttpError(
        503,
        'NOT_CONFIGURED',
        `Stripe is in ${payments} mode but Shippo is in ${shipping} mode`
      );
    }
    return payments;
  },
};
