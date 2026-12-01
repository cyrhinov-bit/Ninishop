/**
 * Formats a monetary amount stored in cents into a formatted USD string.
 * Example: 2999 -> "$29.99"
 */
export function formatCurrency(cents: number): string {
  const dollars = cents / 100;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(dollars);
}

/**
 * Normalizes phone numbers to international digits-only string for WhatsApp wa.me URLs.
 * Example: "+1 (555) 123-4567" -> "15551234567"
 */
export function cleanPhoneNumber(phone?: string | null): string {
  if (!phone) return '';
  return phone.replace(/[^\d]/g, '');
}

export function normalizeWhatsAppNumber(
  phone?: string | null,
  countryCode?: string | null
): string {
  const rawPhone = phone?.trim() ?? '';
  let phoneDigits = cleanPhoneNumber(rawPhone);
  const countryDigits = cleanPhoneNumber(countryCode);
  const hasInternationalPrefix =
    rawPhone.startsWith('+') ||
    phoneDigits.startsWith('00') ||
    (phoneDigits.length > 10 && phoneDigits.startsWith(countryDigits));

  if (phoneDigits.startsWith('00')) {
    phoneDigits = phoneDigits.slice(2);
  }

  if (
    !phoneDigits ||
    !countryDigits ||
    hasInternationalPrefix
  ) {
    return phoneDigits;
  }

  const nationalNumber = phoneDigits.replace(/^0/, '');
  return `${countryDigits}${nationalNumber}`;
}
