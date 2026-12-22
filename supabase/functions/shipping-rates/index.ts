// POST { items, address, language } -> real UPS / USPS / FedEx rates from Shippo.
// Rates are stored server-side; the browser only gets their ids back and
// cannot change a price.
import { fail, handleOptions, HttpError, json, readJson, withErrors } from '../_shared/http.ts';
import { db, getRequestUser } from '../_shared/supabase.ts';
import {
  addressSignature,
  cartSignature,
  cartWeightLb,
  loadActiveBoxes,
  loadShippingSettings,
  originAddress,
  parseAddress,
  parseItems,
  toShippoAddress,
} from '../_shared/checkout.ts';
import { packParcels } from '../_shared/packing.ts';
import { carrierKey, messagesText, shippo, ShippoApiError, ShippoUnreachableError } from '../_shared/shippo.ts';

Deno.serve((req) =>
  withErrors('shipping-rates', async () => {
    const preflight = handleOptions(req);
    if (preflight) return preflight;
    if (req.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED', 'Use POST');

    const body = await readJson<{ items?: unknown; address?: unknown; language?: string }>(req);
    const language = body.language === 'fr' ? 'fr' : 'en';
    const items = parseItems(body.items);
    const address = parseAddress(body.address);

    const settings = await loadShippingSettings();
    const boxes = await loadActiveBoxes();
    const totalLb = await cartWeightLb(items, language);
    const parcels = packParcels(totalLb, boxes);

    try {
      // 1. Address validation by Shippo (USPS address database for US).
      const validated = await shippo.validateAddress(toShippoAddress(address));
      if (validated.validation_results && validated.validation_results.is_valid === false) {
        throw new HttpError(422, 'INVALID_ADDRESS', 'The carrier could not validate this address', {
          messages: (validated.validation_results.messages ?? []).map((m) => m.text).filter(Boolean),
        });
      }
      const addressTo = {
        ...toShippoAddress(address),
        // Keep the normalized fields returned by the validation when present.
        street1: validated.street1 || address.addressLine1,
        street2: validated.street2 || address.addressLine2 || undefined,
        city: validated.city || address.city,
        state: validated.state || address.state,
        zip: validated.zip || address.zipCode,
      };

      // 2. Rates for the packed parcels.
      const shipment = await shippo.createShipment(originAddress(settings), addressTo, parcels);
      const enabled = new Set(settings.enabled_carriers);
      const usable = shipment.rates
        .map((rate) => ({ rate, carrier: carrierKey(rate.provider), cents: Math.round(parseFloat(rate.amount) * 100) }))
        .filter(
          (r) =>
            r.carrier !== null &&
            enabled.has(r.carrier) &&
            r.rate.currency?.toUpperCase() === 'USD' &&
            Number.isFinite(r.cents) &&
            r.cents >= 0
        )
        .sort((a, b) => a.cents - b.cents);

      if (usable.length === 0) {
        console.warn('[shipping-rates] no usable rate', messagesText(shipment.messages));
        throw new HttpError(422, 'NO_RATES', 'No carrier offered a rate for this shipment', {
          messages: (shipment.messages ?? []).map((m) => m.text).filter(Boolean),
        });
      }

      // 3. Persist the quote so checkout can verify the chosen rate.
      const user = await getRequestUser(req);
      const expiresAt = new Date(Date.now() + settings.rate_validity_minutes * 60_000).toISOString();
      const { data: quote, error: quoteError } = await db()
        .from('shipping_quotes')
        .insert({
          user_id: user?.id ?? null,
          cart_signature: await cartSignature(items),
          address_signature: await addressSignature(address),
          address_to: addressTo,
          parcels,
          shippo_shipment_id: shipment.object_id,
          expires_at: expiresAt,
        })
        .select('id')
        .single();
      if (quoteError || !quote) throw new HttpError(500, 'DATABASE_ERROR', quoteError?.message ?? 'Quote not saved');

      const { data: rates, error: ratesError } = await db()
        .from('shipping_rates')
        .insert(
          usable.map(({ rate, carrier, cents }) => ({
            quote_id: quote.id,
            shippo_rate_id: rate.object_id,
            carrier,
            carrier_name: rate.provider,
            service_name: rate.servicelevel?.name ?? rate.servicelevel?.token ?? rate.provider,
            servicelevel_token: rate.servicelevel?.token ?? '',
            amount_cents: cents,
            currency: 'USD',
            estimated_days: rate.estimated_days ?? null,
            duration_terms: rate.duration_terms ?? null,
            arrives_by: rate.arrives_by ?? null,
            carrier_logo_url: rate.provider_image_75 ?? null,
          }))
        )
        .select('id, carrier, carrier_name, service_name, amount_cents, currency, estimated_days, duration_terms, arrives_by, carrier_logo_url');
      if (ratesError) throw new HttpError(500, 'DATABASE_ERROR', ratesError.message);

      return json(200, {
        quoteId: quote.id,
        expiresAt,
        parcelCount: parcels.length,
        rates: (rates ?? []).sort((a, b) => a.amount_cents - b.amount_cents),
      });
    } catch (err) {
      if (err instanceof ShippoUnreachableError) {
        throw new HttpError(503, 'SHIPPING_UNAVAILABLE', 'The shipping service is temporarily unavailable', err.message);
      }
      if (err instanceof ShippoApiError) {
        console.error('[shipping-rates] Shippo error', err.status, JSON.stringify(err.body).slice(0, 1000));
        throw new HttpError(
          err.status === 401 ? 503 : 422,
          err.status === 401 ? 'SHIPPING_UNAVAILABLE' : 'NO_RATES',
          'The shipping service refused the request'
        );
      }
      throw err;
    }
  })
);
