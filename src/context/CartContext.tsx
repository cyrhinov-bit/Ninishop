import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Product, ProductVariant } from '../types/product';
import { productService } from '../services/productService';
import { getMaxOrderableQuantity } from '../utils/stock';

export interface CartItem {
  id: string; // unique item id composed of productId + variantId
  productId: string;
  variantId?: string;
  product: Product;
  variant?: ProductVariant;
  quantity: number;
  unitPriceCents: number;
  /** Set when the last refresh found the product unpublished or deleted. */
  isRemovedFromStore?: boolean;
}

export interface CartItemAvailability {
  /** Largest quantity that can currently be ordered (0 = unavailable). */
  maxQuantity: number;
  /** The item can no longer be ordered at all. */
  isUnavailable: boolean;
  /** The item is available, but in a smaller quantity than in the cart. */
  exceedsStock: boolean;
}

interface CartContextType {
  items: CartItem[];
  totalItemsCount: number;
  subtotalCents: number;
  /** True when at least one item must be removed or reduced before checkout. */
  hasUnavailableItems: boolean;
  /**
   * Adds an item, capped to the available stock.
   * Returns false when nothing could be added (unavailable or limit reached).
   */
  addItem: (product: Product, quantity?: number, variant?: ProductVariant) => boolean;
  updateQuantity: (itemId: string, quantity: number) => void;
  removeItem: (itemId: string) => void;
  clearCart: () => void;
  getItemAvailability: (item: CartItem) => CartItemAvailability;
  /** Quantity of a product/variant already in the cart. */
  getCartQuantity: (productId: string, variantId?: string) => number;
  /** Reloads product availability and prices for the items in the cart. */
  refreshAvailability: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = 'ninishop_cart_items_v1';

const buildItemId = (productId: string, variantId?: string) =>
  `${productId}-${variantId ?? 'no-variant'}`;

const maxQuantityFor = (item: CartItem) =>
  item.isRemovedFromStore ? 0 : getMaxOrderableQuantity(item.product, item.variant);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Failed to load cart from localStorage', e);
      return [];
    }
  });

  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.error('Failed to save cart to localStorage', e);
    }
  }, [items]);

  const addItem = (product: Product, quantity: number = 1, variant?: ProductVariant) => {
    const maxQuantity = getMaxOrderableQuantity(product, variant);
    const itemId = buildItemId(product.id, variant?.id);
    const existing = itemsRef.current.find((item) => item.id === itemId);
    const nextQuantity = Math.min(maxQuantity, (existing?.quantity ?? 0) + Math.max(1, quantity));

    if (nextQuantity <= 0 || nextQuantity <= (existing?.quantity ?? 0)) {
      return false;
    }

    const unitPriceCents = variant?.price_override_cents ?? product.base_price_cents;

    const updated: CartItem = {
      id: itemId,
      productId: product.id,
      variantId: variant?.id,
      product,
      variant,
      quantity: nextQuantity,
      unitPriceCents,
    };

    setItems((prevItems) => {
      const index = prevItems.findIndex((item) => item.id === itemId);
      if (index === -1) return [...prevItems, updated];
      const copy = [...prevItems];
      copy[index] = updated;
      return copy;
    });

    return true;
  };

  const removeItem = (itemId: string) => {
    setItems((prevItems) => prevItems.filter((item) => item.id !== itemId));
  };

  const updateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(itemId);
      return;
    }
    setItems((prevItems) =>
      prevItems.map((item) => {
        if (item.id !== itemId) return item;
        // Never raise a line above what the store can deliver; lowering is always allowed.
        const capped = quantity > item.quantity ? Math.min(quantity, maxQuantityFor(item)) : quantity;
        return capped > 0 ? { ...item, quantity: capped } : item;
      })
    );
  };

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const getItemAvailability = (item: CartItem): CartItemAvailability => {
    const maxQuantity = maxQuantityFor(item);
    return {
      maxQuantity,
      isUnavailable: maxQuantity <= 0,
      exceedsStock: maxQuantity > 0 && item.quantity > maxQuantity,
    };
  };

  const getCartQuantity = (productId: string, variantId?: string) =>
    items.find((item) => item.id === buildItemId(productId, variantId))?.quantity ?? 0;

  const refreshAvailability = useCallback(async () => {
    const productIds = [...new Set(itemsRef.current.map((item) => item.productId))];
    if (productIds.length === 0) return;

    let freshProducts: Product[];
    try {
      freshProducts = await productService.getPublishedProductsByIds(productIds);
    } catch {
      // Keep the saved snapshot: the server re-checks stock when the order is placed.
      return;
    }

    const byId = new Map(freshProducts.map((product) => [product.id, product]));

    setItems((prevItems) =>
      prevItems.map((item) => {
        const product = byId.get(item.productId);
        if (!product) return { ...item, isRemovedFromStore: true };

        const variant = item.variantId
          ? product.variants?.find((v) => v.id === item.variantId)
          : undefined;

        if (item.variantId && !variant) {
          return { ...item, product, isRemovedFromStore: true };
        }

        return {
          ...item,
          product,
          variant,
          unitPriceCents: variant?.price_override_cents ?? product.base_price_cents,
          isRemovedFromStore: false,
        };
      })
    );
  }, []);

  const totalItemsCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotalCents = items.reduce(
    (sum, item) => sum + item.unitPriceCents * item.quantity,
    0
  );
  const hasUnavailableItems = items.some((item) => item.quantity > maxQuantityFor(item));

  return (
    <CartContext.Provider
      value={{
        items,
        totalItemsCount,
        subtotalCents,
        hasUnavailableItems,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        getItemAvailability,
        getCartQuantity,
        refreshAvailability,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = (): CartContextType => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
