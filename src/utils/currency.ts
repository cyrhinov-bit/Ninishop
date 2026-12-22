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
 * Keeps only the digits of a phone number, used to group customers.
 * Example: "+1 (555) 123-4567" -> "15551234567"
 */
export function cleanPhoneNumber(phone?: string | null): string {
  if (!phone) return '';
  return phone.replace(/[^\d]/g, '');
}
