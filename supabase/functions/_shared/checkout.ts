// Cart, address and settings helpers shared by shipping-rates and checkout-create.
import { HttpError, sha256 } from './http.ts';
import { db } from './supabase.ts';
import { toPounds, type ShippingBox, type WeightUnit } from './packing.ts';
import type { ShippoAddressInput } from './shippo.ts';

export interface CartItemInput {
  product_id: string;
  variant_id?: string | null;
  quantity: number;
}

export interface AddressInput {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  zipCode: string;
  notes?: string | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATE_RE = /^[A-Z]{2}$/;
const ZIP_RE = /^\d{5}(-\d{4})?$/;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID_RE.test(value);

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export function parseItems(raw: unknown): CartItemInput[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 50) {
    throw new HttpError(400, 'INVALID_CART', 'The cart must contain between 1 and 50 lines');
  }
  return raw.map((item) => {
    const entry = item as Record<string, unknown>;
    const quantity = Number(entry.quantity);
    if (!isUuid(entry.product_id) || (entry.variant_id != null && !isUuid(entry.variant_id))) {
      throw new HttpError(400, 'INVALID_CART', 'Invalid product reference');
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      throw new HttpError(400, 'INVALID_CART', 'Invalid quantity');
    }
    return {
      product_id: entry.product_id,
      variant_id: (entry.variant_id as string | null | undefined) ?? null,
      quantity,
    };
  });
}

export function parseAddress(raw: unknown): AddressInput {
  const a = (raw ?? {}) as Record<string, unknown>;
  const address: AddressInput = {
    firstName: text(a.firstName, 100),
    lastName: text(a.lastName, 100),
    phone: text(a.phone, 40),
    email: text(a.email, 200).toLowerCase(),
    addressLine1: text(a.addressLine1, 200),
    addressLine2: text(a.addressLine2, 200) || null,
    city: text(a.city, 100),
    state: text(a.state, 2).toUpperCase(),
    zipCode: text(a.zipCode, 10),
    notes: text(a.notes, 1000) || null,
  };

  const problems: string[] = [];
  if (!address.firstName || !address.lastName) problems.push('name');
  if (!EMAIL_RE.test(address.email)) problems.push('email');
  if (address.phone.replace(/\D/g, '').length < 10) problems.push('phone');
  if (!address.addressLine1 || !address.city) problems.push('address');
  if (!STATE_RE.test(address.state)) problems.push('state');
  if (!ZIP_RE.test(address.zipCode)) problems.push('zip');
  if (problems.length > 0) {
    throw new HttpError(422, 'INVALID_ADDRESS', 'The shipping address is incomplete', { fields: problems });
  }
  return address;
}

/** Identifies a cart content: a rate is only valid for the cart it was quoted for. */
export function cartSignature(items: CartItemInput[]): Promise<string> {
  const merged = new Map<string, number>();
  for (const item of items) {
    const key = `${item.product_id}:${item.variant_id ?? ''}`;
    merged.set(key, (merged.get(key) ?? 0) + item.quantity);
  }
  const canonical = [...merged.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, qty]) => `${key}:${qty}`)
    .join('|');
  return sha256(canonical);
}

/** Identifies a destination: a rate is only valid for the address it was quoted for. */
export function addressSignature(address: AddressInput): Promise<string> {
  const norm = (value?: string | null) => (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  return sha256(
    [address.addressLine1, address.addressLine2, address.city, address.state, address.zipCode.slice(0, 5)]
      .map(norm)
      .join('|')
  );
}

export function toShippoAddress(address: AddressInput): ShippoAddressInput {
  return {
    name: `${address.firstName} ${address.lastName}`.trim(),
    street1: address.addressLine1,
    street2: address.addressLine2 || undefined,
    city: address.city,
    state: address.state,
    zip: address.zipCode,
    country: 'US',
    phone: address.phone,
    email: address.email,
  };
}

export interface ShippingSettings {
  enabled_carriers: string[];
  origin_name: string;
  origin_company: string | null;
  origin_street1: string;
  origin_street2: string | null;
  origin_city: string;
  origin_state: string;
  origin_zip: string;
  origin_country: string;
  origin_phone: string;
  origin_email: string | null;
  rate_validity_minutes: number;
  label_file_type: string;
}

export async function loadShippingSettings(): Promise<ShippingSettings> {
  const { data, error } = await db().from('shipping_settings').select('*').eq('id', true).maybeSingle();
  if (error) throw new HttpError(500, 'DATABASE_ERROR', error.message);
  const settings = data as ShippingSettings | null;
  if (
    !settings ||
    !settings.origin_name ||
    !settings.origin_street1 ||
    !settings.origin_city ||
    !settings.origin_state ||
    !settings.origin_zip ||
    !settings.origin_phone
  ) {
    throw new HttpError(503, 'SHIPPING_NOT_CONFIGURED', 'The ship-from address is not configured');
  }
  if (!settings.enabled_carriers?.length) {
    throw new HttpError(503, 'SHIPPING_NOT_CONFIGURED', 'No carrier is enabled');
  }
  return settings;
}

export function originAddress(settings: ShippingSettings): ShippoAddressInput {
  return {
    name: settings.origin_name,
    company: settings.origin_company || undefined,
    street1: settings.origin_street1,
    street2: settings.origin_street2 || undefined,
    city: settings.origin_city,
    state: settings.origin_state,
    zip: settings.origin_zip,
    country: settings.origin_country || 'US',
    phone: settings.origin_phone,
    email: settings.origin_email || undefined,
  };
}

export async function loadActiveBoxes(): Promise<ShippingBox[]> {
  const { data, error } = await db()
    .from('shipping_boxes')
    .select('id, name, length, width, height, distance_unit, max_weight, empty_weight, weight_unit')
    .eq('is_active', true);
  if (error) throw new HttpError(500, 'DATABASE_ERROR', error.message);
  return (data ?? []).map((b) => ({
    ...b,
    length: Number(b.length),
    width: Number(b.width),
    height: Number(b.height),
    max_weight: Number(b.max_weight),
    empty_weight: Number(b.empty_weight),
  })) as ShippingBox[];
}

/**
 * Total weight of the cart in pounds. Refuses the quote when a product is
 * unavailable or has no weight: no rate is ever guessed.
 */
export async function cartWeightLb(items: CartItemInput[], language: 'en' | 'fr'): Promise<number> {
  const productIds = [...new Set(items.map((i) => i.product_id))];
  const { data, error } = await db()
    .from('products')
    .select('id, name_en, name_fr, is_published, weight, weight_unit, variants:product_variants(id, weight, is_active)')
    .in('id', productIds);
  if (error) throw new HttpError(500, 'DATABASE_ERROR', error.message);

  const products = new Map((data ?? []).map((p) => [p.id as string, p]));
  const missingWeight: string[] = [];
  let total = 0;

  for (const item of items) {
    const product = products.get(item.product_id);
    if (!product || !product.is_published) {
      throw new HttpError(409, 'PRODUCT_UNAVAILABLE', 'A product in the cart is no longer available');
    }
    const variant = item.variant_id
      ? (product.variants as Array<{ id: string; weight: number | null; is_active: boolean }>).find(
          (v) => v.id === item.variant_id
        )
      : undefined;
    if (item.variant_id && (!variant || !variant.is_active)) {
      throw new HttpError(409, 'PRODUCT_UNAVAILABLE', 'A product option in the cart is no longer available');
    }

    const weight = Number(variant?.weight ?? product.weight);
    if (!weight || weight <= 0) {
      missingWeight.push(language === 'fr' ? product.name_fr : product.name_en);
      continue;
    }
    total += toPounds(weight, product.weight_unit as WeightUnit) * item.quantity;
  }

  if (missingWeight.length > 0) {
    throw new HttpError(422, 'MISSING_WEIGHT', 'Some products have no shipping weight', {
      products: [...new Set(missingWeight)],
    });
  }
  return total;
}
