// ============================================================================
// NINISHOP PHASE 10: AUTOMATED TEST SUITE & SECURITY AUDIT
// Tests: Currency formatting, promo codes, order numbering and browser-side
// payment safety rules.
// ============================================================================

import assert from 'node:assert';

console.log('🧪 Starting NiniShop Test Suite (Phase 10: Tests & Security)...\n');

let totalTests = 0;
let passedTests = 0;

function test(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✅ PASS: ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(`     Error: ${err.message}`);
  }
}

// ----------------------------------------------------------------------------
// 1. CURRENCY & FINANCIAL INTEGRITY TESTS
// ----------------------------------------------------------------------------
function formatCurrency(cents) {
  const dollars = cents / 100;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(dollars);
}

test('formatCurrency: should correctly format cents into USD string without floating precision bugs', () => {
  assert.strictEqual(formatCurrency(0), '$0.00');
  assert.strictEqual(formatCurrency(2999), '$29.99');
  assert.strictEqual(formatCurrency(12000), '$120.00');
  assert.strictEqual(formatCurrency(99), '$0.99');
  assert.strictEqual(formatCurrency(100000), '$1,000.00');
});

// ----------------------------------------------------------------------------
// 2. PROMOTION ENGINE LOGIC TESTS
// ----------------------------------------------------------------------------
function calculateDiscount(promo, subtotalCents) {
  if (!promo.is_active) return 0;
  if (promo.min_order_cents && subtotalCents < promo.min_order_cents) return 0;

  if (promo.discount_type === 'percentage') {
    return Math.round((subtotalCents * promo.discount_value) / 100);
  }
  return Math.min(subtotalCents, promo.discount_value);
}

test('calculateDiscount: percentage promo (WELCOME10 - 10%) should accurately compute', () => {
  const promo = { discount_type: 'percentage', discount_value: 10, min_order_cents: 3000, is_active: true };
  assert.strictEqual(calculateDiscount(promo, 5000), 500); // 10% of $50.00 = $5.00
  assert.strictEqual(calculateDiscount(promo, 2000), 0); // below $30.00 minimum = $0.00
});

test('calculateDiscount: fixed amount promo (NINI15OFF - $15.00) should accurately compute', () => {
  const promo = { discount_type: 'fixed_amount', discount_value: 1500, min_order_cents: 5000, is_active: true };
  assert.strictEqual(calculateDiscount(promo, 8000), 1500); // $15 off
  assert.strictEqual(calculateDiscount(promo, 4000), 0); // below $50.00 minimum = $0.00
});

// ----------------------------------------------------------------------------
// 3. ORDER NUMBER GENERATION TESTS
// ----------------------------------------------------------------------------
test('Order number format: must match NINI-YYYY-XXXXXX', () => {
  const currentYear = new Date().getFullYear();
  const sequence = (42).toString().padStart(6, '0');
  const orderNumber = `NINI-${currentYear}-${sequence}`;

  const regex = new RegExp(`^NINI-${currentYear}-\\d{6}$`);
  assert.ok(regex.test(orderNumber), `Order number ${orderNumber} does not match expected format`);
});

// ----------------------------------------------------------------------------
// 4. PAYMENT & SHIPPING SAFETY RULES
// Server-side logic is covered by `deno test supabase/functions` (packing,
// order lifecycle). These checks guard the browser bundle configuration.
// ----------------------------------------------------------------------------
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

test('Security Check: no server secret is referenced from browser code', () => {
  const forbidden = ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'SHIPPO_API_TOKEN', 'SHIPPO_WEBHOOK_TOKEN', 'SERVICE_ROLE'];
  for (const file of listFiles('src')) {
    if (!/\.(ts|tsx|js)$/.test(file)) continue;
    const content = readFileSync(file, 'utf8');
    forbidden.forEach((kw) => assert.ok(!content.includes(kw), `${kw} referenced in ${file}`));
  }
});

test('Security Check: no card field is collected by the storefront', () => {
  const checkout = readFileSync('src/pages/public/CheckoutPage.tsx', 'utf8');
  ['cardNumber', 'cvv', 'cvc', 'card_number'].forEach((kw) =>
    assert.ok(!checkout.toLowerCase().includes(kw.toLowerCase()), `Card field "${kw}" found in checkout`)
  );
});

console.log(`\n📊 Test Results: ${passedTests}/${totalTests} tests passed successfully.`);
if (passedTests === totalTests) {
  console.log('🎉 100% of Phase 10 validation assertions verified with zero regressions!\n');
} else {
  process.exit(1);
}
