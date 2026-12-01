/**
 * Builds a URL-safe slug from a product name.
 * Handles French accents (é -> e) and collapses separators.
 */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

/**
 * Generates a reasonably unique SKU when the admin does not provide one.
 * Example: NINI-HOOD-1A2B3C4D
 */
export function generateSku(name: string): string {
  const prefix = slugify(name).replace(/-/g, '').slice(0, 4).toUpperCase() || 'NINI';
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const random = Math.random().toString(36).slice(2, 4).toUpperCase();
  return `NINI-${prefix}-${stamp}${random}`;
}
