// Unit tests for the pure server-side helpers (no network, no database).
// Run: deno test --node-modules-dir=none supabase/functions/_shared/shared_test.ts
import assert from 'node:assert/strict';
import { packParcels, toPounds, type ShippingBox } from './packing.ts';
import { addressSignature, cartSignature, parseAddress, parseItems } from './checkout.ts';
import { mapTrackingStatus } from './labels.ts';
import { shippoMode, stripeMode } from './env.ts';
import { HttpError } from './http.ts';

const box = (over: Partial<ShippingBox>): ShippingBox => ({
  id: crypto.randomUUID(),
  name: 'Box',
  length: 10,
  width: 8,
  height: 4,
  distance_unit: 'in',
  max_weight: 10,
  empty_weight: 0.5,
  weight_unit: 'lb',
  ...over,
});

const errorCode = (fn: () => unknown) => {
  try {
    fn();
  } catch (err) {
    return err instanceof HttpError ? err.code : String(err);
  }
  return null;
};

Deno.test('toPounds converts every supported unit', () => {
  assert.equal(toPounds(16, 'oz'), 1);
  assert.equal(toPounds(1, 'lb'), 1);
  assert.ok(Math.abs(toPounds(1, 'kg') - 2.20462) < 1e-4);
  assert.ok(Math.abs(toPounds(1000, 'g') - 2.20462) < 1e-4);
});

Deno.test('packParcels picks the smallest box that fits, empty weight included', () => {
  const small = box({ name: 'S', max_weight: 5, empty_weight: 0.5, length: 6 });
  const large = box({ name: 'L', max_weight: 30, empty_weight: 1, length: 18 });
  const parcels = packParcels(3, [large, small]);
  assert.equal(parcels.length, 1);
  assert.equal(parcels[0].length, '6');
  assert.equal(parcels[0].weight, '3.500');
  assert.equal(parcels[0].mass_unit, 'lb');
});

Deno.test('packParcels splits a heavy order across copies of the largest box', () => {
  const large = box({ max_weight: 21, empty_weight: 1 }); // 20 lb of content
  const parcels = packParcels(50, [large]);
  assert.equal(parcels.length, 3);
  parcels.forEach((p) => assert.equal(p.weight, (50 / 3 + 1).toFixed(3)));
});

Deno.test('packParcels refuses an empty box list and oversized orders', () => {
  assert.equal(errorCode(() => packParcels(1, [])), 'SHIPPING_NOT_CONFIGURED');
  assert.equal(errorCode(() => packParcels(500, [box({ max_weight: 10, empty_weight: 0 })])), 'ORDER_TOO_HEAVY');
});

Deno.test('packParcels handles box weights expressed in kg', () => {
  const kgBox = box({ max_weight: 5, empty_weight: 0.2, weight_unit: 'kg' }); // ~10.58 lb content
  const parcels = packParcels(10, [kgBox]);
  assert.equal(parcels.length, 1);
  assert.equal(parcels[0].weight, (10 + 0.2 * 2.2046226218).toFixed(3));
});

const P1 = '11111111-1111-4111-8111-111111111111';
const P2 = '22222222-2222-4222-8222-222222222222';

Deno.test('parseItems validates references and quantities', () => {
  assert.deepEqual(parseItems([{ product_id: P1, quantity: 2 }]), [{ product_id: P1, variant_id: null, quantity: 2 }]);
  assert.equal(errorCode(() => parseItems([])), 'INVALID_CART');
  assert.equal(errorCode(() => parseItems([{ product_id: 'x', quantity: 1 }])), 'INVALID_CART');
  assert.equal(errorCode(() => parseItems([{ product_id: P1, quantity: 0 }])), 'INVALID_CART');
  assert.equal(errorCode(() => parseItems([{ product_id: P1, quantity: 101 }])), 'INVALID_CART');
  assert.equal(errorCode(() => parseItems([{ product_id: P1, quantity: 1.5 }])), 'INVALID_CART');
});

Deno.test('cartSignature ignores line order and merges duplicate lines', async () => {
  const a = await cartSignature([
    { product_id: P1, variant_id: null, quantity: 1 },
    { product_id: P2, variant_id: null, quantity: 2 },
    { product_id: P1, variant_id: null, quantity: 1 },
  ]);
  const b = await cartSignature([
    { product_id: P2, variant_id: null, quantity: 2 },
    { product_id: P1, variant_id: null, quantity: 2 },
  ]);
  const c = await cartSignature([
    { product_id: P2, variant_id: null, quantity: 3 },
    { product_id: P1, variant_id: null, quantity: 2 },
  ]);
  assert.equal(a, b);
  assert.notEqual(a, c);
});

const validAddress = {
  firstName: 'Jane',
  lastName: 'Doe',
  phone: '(555) 123-4567',
  email: 'Jane@Example.com',
  addressLine1: '1 Main St',
  city: 'Austin',
  state: 'tx',
  zipCode: '78701',
};

Deno.test('parseAddress normalises and rejects incomplete addresses', () => {
  const parsed = parseAddress(validAddress);
  assert.equal(parsed.state, 'TX');
  assert.equal(parsed.email, 'jane@example.com');
  assert.equal(parsed.addressLine2, null);
  assert.equal(errorCode(() => parseAddress({ ...validAddress, zipCode: '123' })), 'INVALID_ADDRESS');
  assert.equal(errorCode(() => parseAddress({ ...validAddress, phone: '123' })), 'INVALID_ADDRESS');
  assert.equal(errorCode(() => parseAddress({ ...validAddress, email: 'nope' })), 'INVALID_ADDRESS');
});

Deno.test('addressSignature ignores case, spacing and ZIP+4, not the street', async () => {
  const base = parseAddress(validAddress);
  const same = parseAddress({ ...validAddress, addressLine1: '  1  MAIN st ', zipCode: '78701-1234' });
  const other = parseAddress({ ...validAddress, addressLine1: '2 Main St' });
  assert.equal(await addressSignature(base), await addressSignature(same));
  assert.notEqual(await addressSignature(base), await addressSignature(other));
});

Deno.test('mapTrackingStatus maps Shippo statuses to shipment statuses', () => {
  const s = (status: string, code?: string) =>
    mapTrackingStatus({ status, substatus: code ? { code } : null } as never);
  assert.equal(s('PRE_TRANSIT'), 'pre_transit');
  assert.equal(s('TRANSIT'), 'in_transit');
  assert.equal(s('TRANSIT', 'out_for_delivery'), 'out_for_delivery');
  assert.equal(s('DELIVERED'), 'delivered');
  assert.equal(s('RETURNED'), 'returned');
  assert.equal(s('FAILURE', 'delivery_attempted'), 'failed_delivery');
  assert.equal(s('FAILURE', 'address_issue'), 'exception');
  assert.equal(s('UNKNOWN'), null);
  assert.equal(mapTrackingStatus(null), null);
});

Deno.test('Stripe and Shippo modes are read from key prefixes', () => {
  assert.equal(stripeMode('sk_test_abc'), 'test');
  assert.equal(stripeMode('sk_live_abc'), 'live');
  assert.equal(stripeMode('rk_live_abc'), 'live');
  assert.equal(shippoMode('shippo_test_abc'), 'test');
  assert.equal(shippoMode('shippo_live_abc'), 'live');
});
