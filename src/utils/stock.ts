import { Product, ProductVariant } from '../types/product';

type StockFields = Pick<
  Product,
  'track_inventory' | 'stock_quantity' | 'is_in_stock' | 'low_stock_threshold'
> & {
  variants?: ProductVariant[];
};

/**
 * Products can either track an exact quantity or expose a simple
 * in-stock/out-of-stock status. Variant quantities only matter when the
 * product tracks exact quantities.
 */
export function getAvailableStock(product: StockFields): number {
  if (!product.track_inventory) {
    return product.is_in_stock ? 1 : 0;
  }

  const variants = product.variants ?? [];
  if (variants.length > 0) {
    return variants.reduce(
      (total, variant) =>
        total + (variant.is_active ? Math.max(0, variant.stock_quantity) : 0),
      0
    );
  }

  return product.stock_quantity;
}

export function isProductOutOfStock(product: StockFields): boolean {
  if (!product.track_inventory) return !product.is_in_stock;
  return getAvailableStock(product) <= 0;
}

export function isProductLowStock(product: StockFields): boolean {
  if (!product.track_inventory) return false;
  const stock = getAvailableStock(product);
  return stock > 0 && stock <= product.low_stock_threshold;
}

/** Per-line quantity ceiling enforced by the create_public_order RPC. */
export const MAX_LINE_QUANTITY = 100;

/**
 * Largest quantity of one cart line the store can currently accept.
 * Mirrors the server checks: an inactive variant or a status-only product
 * marked out of stock is unavailable; tracked products are capped by the
 * selected variant's stock, or by the product's own stock without a variant.
 */
export function getMaxOrderableQuantity(
  product: StockFields,
  variant?: ProductVariant
): number {
  if (variant && !variant.is_active) return 0;

  if (!product.track_inventory) {
    return product.is_in_stock ? MAX_LINE_QUANTITY : 0;
  }

  const stock = variant ? variant.stock_quantity : product.stock_quantity;
  return Math.min(MAX_LINE_QUANTITY, Math.max(0, stock));
}

export function isVariantOutOfStock(
  product: StockFields,
  variant?: ProductVariant
): boolean {
  if (!variant) return isProductOutOfStock(product);
  if (!product.track_inventory) return !product.is_in_stock;
  return variant.stock_quantity <= 0;
}
