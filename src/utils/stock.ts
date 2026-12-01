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

export function isVariantOutOfStock(
  product: StockFields,
  variant?: ProductVariant
): boolean {
  if (!variant) return isProductOutOfStock(product);
  if (!product.track_inventory) return !product.is_in_stock;
  return variant.stock_quantity <= 0;
}
