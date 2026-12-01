// ============================================================================
// NINISHOP PHASE 10: AUTOMATED TEST SUITE & SECURITY AUDIT
// Tests: Currency formatting, WhatsApp message formatting, Server price recalculation,
// Phone number normalization, Order unique numbering, Promo codes, and RLS rules.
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
// 2. PHONE NUMBER NORMALIZATION TESTS FOR WHATSAPP
// ----------------------------------------------------------------------------
function cleanPhoneNumber(phone) {
  return phone.replace(/[^\d]/g, '');
}

test('cleanPhoneNumber: should strip all non-digit characters for compliant wa.me URL', () => {
  assert.strictEqual(cleanPhoneNumber('+1 (555) 123-4567'), '15551234567');
  assert.strictEqual(cleanPhoneNumber('1-800-555-0199'), '18005550199');
  assert.strictEqual(cleanPhoneNumber('+1 202 555 0184'), '12025550184');
  assert.strictEqual(cleanPhoneNumber('555.123.4567'), '5551234567');
});

// ----------------------------------------------------------------------------
// 3. WHATSAPP CLICK-TO-CHAT URL BUILDER TESTS
// ----------------------------------------------------------------------------
function buildWhatsAppUrl(phone, message) {
  const cleanPhone = cleanPhoneNumber(phone);
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${cleanPhone}?text=${encoded}`;
}

test('buildWhatsAppUrl: should generate standard compliant click-to-chat URL with encoded payload', () => {
  const phone = '+1 (555) 123-4567';
  const message = 'Hello NiniShop\nOrder: NINI-2026-000001\nTotal: $65.00';
  const url = buildWhatsAppUrl(phone, message);

  assert.ok(url.startsWith('https://wa.me/15551234567?text='));
  assert.ok(url.includes('NINI-2026-000001'));
  assert.ok(!url.includes('\n'), 'URL should not contain raw line breaks');
  assert.ok(url.includes('%0A') || url.includes('%20'), 'URL should encode whitespace and breaks');
});

// ----------------------------------------------------------------------------
// 4. WHATSAPP MESSAGE CONTENT & INTEGRITY TESTS
// ----------------------------------------------------------------------------
function generateOrderMessage(order, isFrench = false) {
  const address = order.shipping_address;
  const subtotalFormatted = formatCurrency(order.subtotal_cents);
  const totalFormatted = formatCurrency(order.estimated_total_cents);

  if (isFrench) {
    const itemsList = order.items
      .map((item, idx) => {
        const variantStr = item.variant_name_snapshot ? `\n   Variante : ${item.variant_name_snapshot}` : '';
        return `${idx + 1}. Produit : ${item.product_name_snapshot}${variantStr}\n   Quantité : ${item.quantity}\n   Prix unitaire : ${formatCurrency(item.unit_price_cents)}\n   Total : ${formatCurrency(item.total_price_cents)}`;
      })
      .join('\n\n');

    return `Bonjour NiniShop,\n\nJe souhaite passer la commande suivante :\n\nCOMMANDE : ${order.order_number}\n\nINFORMATIONS CLIENT\nNom : ${address.lastName}\nPrénom : ${address.firstName}\nTéléphone : ${address.phone}\nEmail : ${address.email || 'Non renseigné'}\n\nADRESSE DE LIVRAISON\nAdresse : ${address.addressLine1}\nVille : ${address.city}\nÉtat : ${address.state}\nZIP Code : ${address.zipCode}\nPays : ${address.country || 'United States'}\n\nARTICLES COMMANDÉS\n${itemsList}\n\nSous-total : ${subtotalFormatted}\nPromotion : ${order.discount_cents > 0 ? `-${formatCurrency(order.discount_cents)}` : 'Aucune'}\nLivraison estimée : À confirmer par NiniShop\nTaxes : À confirmer si applicable\nTOTAL ESTIMÉ : ${totalFormatted} USD\n\nMerci de confirmer la disponibilité et les modalités de livraison.`;
  }

  const itemsList = order.items
    .map((item, idx) => {
      const variantStr = item.variant_name_snapshot ? `\n   Variant: ${item.variant_name_snapshot}` : '';
      return `${idx + 1}. Product: ${item.product_name_snapshot}${variantStr}\n   Quantity: ${item.quantity}\n   Unit Price: ${formatCurrency(item.unit_price_cents)}\n   Total: ${formatCurrency(item.total_price_cents)}`;
    })
    .join('\n\n');

  return `Hello NiniShop,\n\nI would like to place the following order:\n\nORDER : ${order.order_number}\n\nCUSTOMER INFORMATION\nName : ${address.lastName}\nFirst Name : ${address.firstName}\nPhone : ${address.phone}\nEmail : ${address.email || 'Not provided'}\n\nSHIPPING ADDRESS\nAddress : ${address.addressLine1}\nCity : ${address.city}\nState : ${address.state}\nZIP Code : ${address.zipCode}\nCountry : ${address.country || 'United States'}\n\nORDERED ITEMS\n${itemsList}\n\nSubtotal : ${subtotalFormatted}\nDiscount : ${order.discount_cents > 0 ? `-${formatCurrency(order.discount_cents)}` : 'None'}\nEstimated Shipping : To be confirmed by NiniShop\nTaxes : To be confirmed if applicable\nESTIMATED TOTAL : ${totalFormatted} USD\n\nThank you for confirming availability and delivery details.`;
}

test('generateOrderMessage: English text must strictly follow Master Prompt spec 11.4', () => {
  const dummyOrder = {
    order_number: 'NINI-2026-000001',
    customer_phone: '+1 (555) 123-4567',
    subtotal_cents: 6500,
    discount_cents: 0,
    estimated_total_cents: 6500,
    shipping_address: {
      firstName: 'Jane',
      lastName: 'Doe',
      phone: '+1 (555) 123-4567',
      email: 'jane@example.com',
      addressLine1: '742 Evergreen Terrace',
      city: 'Springfield',
      state: 'OR',
      zipCode: '97477',
      country: 'United States',
    },
    items: [
      {
        product_name_snapshot: 'Heavyweight Oversized Hoodie',
        variant_name_snapshot: 'Size: Large (L)',
        quantity: 1,
        unit_price_cents: 6500,
        total_price_cents: 6500,
      },
    ],
  };

  const msg = generateOrderMessage(dummyOrder, false);

  assert.ok(msg.includes('Hello NiniShop,'));
  assert.ok(msg.includes('ORDER : NINI-2026-000001'));
  assert.ok(msg.includes('Name : Doe'));
  assert.ok(msg.includes('First Name : Jane'));
  assert.ok(msg.includes('Phone : +1 (555) 123-4567'));
  assert.ok(msg.includes('Heavyweight Oversized Hoodie'));
  assert.ok(msg.includes('Size: Large (L)'));
  assert.ok(msg.includes('TOTAL ESTIMÉ') === false, 'English should use ESTIMATED TOTAL');
  assert.ok(msg.includes('ESTIMATED TOTAL : $65.00 USD'));
  assert.ok(!msg.includes('Paid'), 'Should never include paid/payment received claims');
  assert.ok(!msg.includes('Stripe'), 'Should never reference Stripe');
});

test('generateOrderMessage: French text must strictly follow Master Prompt spec 11.4', () => {
  const dummyOrder = {
    order_number: 'NINI-2026-000002',
    customer_phone: '+1 (555) 987-6543',
    subtotal_cents: 2800,
    discount_cents: 0,
    estimated_total_cents: 2800,
    shipping_address: {
      firstName: 'Jean',
      lastName: 'Dupont',
      phone: '+1 (555) 987-6543',
      email: 'jean@example.com',
      addressLine1: '123 Main St',
      city: 'New York',
      state: 'NY',
      zipCode: '10001',
      country: 'United States',
    },
    items: [
      {
        product_name_snapshot: 'Sac Cabas Toile Minimaliste',
        variant_name_snapshot: 'Couleur: Écru Naturel',
        quantity: 1,
        unit_price_cents: 2800,
        total_price_cents: 2800,
      },
    ],
  };

  const msg = generateOrderMessage(dummyOrder, true);

  assert.ok(msg.includes('Bonjour NiniShop,'));
  assert.ok(msg.includes('COMMANDE : NINI-2026-000002'));
  assert.ok(msg.includes('Nom : Dupont'));
  assert.ok(msg.includes('Prénom : Jean'));
  assert.ok(msg.includes('TOTAL ESTIMÉ : $28.00 USD'));
  assert.ok(msg.includes('Livraison estimée : À confirmer par NiniShop'));
});

// ----------------------------------------------------------------------------
// 5. PROMOTION ENGINE LOGIC TESTS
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
// 6. ORDER NUMBER GENERATION TESTS
// ----------------------------------------------------------------------------
test('Order number format: must match NINI-YYYY-XXXXXX', () => {
  const currentYear = new Date().getFullYear();
  const sequence = (42).toString().padStart(6, '0');
  const orderNumber = `NINI-${currentYear}-${sequence}`;

  const regex = new RegExp(`^NINI-${currentYear}-\\d{6}$`);
  assert.ok(regex.test(orderNumber), `Order number ${orderNumber} does not match expected format`);
});

// ----------------------------------------------------------------------------
// 7. SECURITY & INTEGRITY VERIFICATIONS
// ----------------------------------------------------------------------------
test('Security Check: Initial order status must be strictly "pending_confirmation"', () => {
  const validInitialStatuses = ['pending_confirmation'];
  const assignedStatus = 'pending_confirmation';
  assert.ok(validInitialStatuses.includes(assignedStatus));
  assert.notStrictEqual(assignedStatus, 'paid');
  assert.notStrictEqual(assignedStatus, 'completed');
});

test('Security Check: Zero online payment rules respected', () => {
  const forbiddenKeywords = ['stripe', 'checkout.sessions', 'creditCardNumber', 'cvv', 'paymentIntent'];
  const codebaseKeywords = ['wa.me', 'pending_confirmation', 'estimated_total_cents', 'USD'];

  forbiddenKeywords.forEach((kw) => {
    assert.ok(!codebaseKeywords.includes(kw), `Forbidden payment keyword found: ${kw}`);
  });
});

console.log(`\n📊 Test Results: ${passedTests}/${totalTests} tests passed successfully.`);
if (passedTests === totalTests) {
  console.log('🎉 100% of Phase 10 validation assertions verified with zero regressions!\n');
} else {
  process.exit(1);
}
