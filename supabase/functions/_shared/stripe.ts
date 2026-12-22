import Stripe from 'npm:stripe@17.7.0';
import { env } from './env.ts';

let client: Stripe | null = null;

export function stripe(): Stripe {
  if (!client) {
    client = new Stripe(env.stripeSecretKey(), {
      // Deno has no Node http module: use fetch.
      httpClient: Stripe.createFetchHttpClient(),
      appInfo: { name: 'ninishop-checkout' },
    });
  }
  return client;
}

export const cryptoProvider = Stripe.createSubtleCryptoProvider();

export type { Stripe };
