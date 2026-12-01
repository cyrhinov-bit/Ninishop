import { useState, useEffect, useCallback } from 'react';
import { Product } from '../types/product';
import { productService } from '../services/productService';

export function useProducts(onlyPublished: boolean = true) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = onlyPublished
        ? await productService.getPublishedProducts()
        : await productService.getAllProductsAdmin();
      setProducts(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [onlyPublished]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const togglePublish = async (id: string, isPublished: boolean) => {
    await productService.togglePublishStatus(id, isPublished);
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, is_published: isPublished } : p))
    );
  };

  const removeProduct = async (id: string) => {
    await productService.deleteProduct(id);
    setProducts((prev) => prev.filter((p) => p.id !== id));
  };

  return {
    products,
    loading,
    error,
    refetch: fetchProducts,
    togglePublish,
    removeProduct,
  };
}
