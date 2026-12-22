import { supabase } from './supabaseClient';
import { Product, ProductVariant } from '../types/product';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PRODUCT_SELECT = `
  *,
  category:categories(*),
  images:product_images(*),
  variants:product_variants(*)
`;

const productRow = (product: Partial<Product>) => ({
  slug: product.slug || `product-${Date.now()}`,
  sku: product.sku || `NINI-${Date.now().toString().slice(-6)}`,
  product_type: product.product_type ?? 'food_product',
  name_en: product.name_en || 'New Product',
  name_fr: product.name_fr || 'Nouveau Produit',
  short_desc_en: product.short_desc_en || null,
  short_desc_fr: product.short_desc_fr || null,
  desc_en: product.desc_en || null,
  desc_fr: product.desc_fr || null,
  base_price_cents: product.base_price_cents ?? 0,
  compare_at_price_cents: product.compare_at_price_cents ?? null,
  is_featured: product.is_featured ?? false,
  is_published: product.is_published ?? true,
  category_id: product.category_id || null,
  stock_quantity: product.stock_quantity ?? 0,
  track_inventory: product.track_inventory ?? true,
  is_in_stock: product.is_in_stock ?? true,
  low_stock_threshold: product.low_stock_threshold ?? 5,
  weight: product.weight && product.weight > 0 ? product.weight : null,
  weight_unit: product.weight_unit ?? 'lb',
});

const variantRow = (variant: ProductVariant, productId: string) => ({
  product_id: productId,
  sku: variant.sku,
  option_type: variant.option_type,
  option_value_en: variant.option_value_en,
  option_value_fr: variant.option_value_fr,
  price_override_cents: variant.price_override_cents ?? null,
  stock_quantity: variant.stock_quantity ?? 0,
  weight: variant.weight && variant.weight > 0 ? variant.weight : null,
  image_url: variant.image_url || null,
  is_active: variant.is_active ?? true,
});

const withDefaultProductType = (product: Product): Product => ({
  ...product,
  product_type: product.product_type ?? 'food_product',
});

export const productService = {
  /**
   * Fetches published products for the public store catalog.
   */
  async getPublishedProducts(): Promise<Product[]> {
    const { data, error } = await supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('is_published', true)
      .order('is_featured', { ascending: false });

    if (error) {
      console.error('Unable to load products', error.message);
      throw new Error(error.message);
    }

    return ((data ?? []) as unknown as Product[]).map(withDefaultProductType);
  },

  /**
   * Fetches the current state of the given published products, used to
   * refresh the availability of items saved in the cart. Unpublished or
   * deleted products are simply absent from the result.
   */
  async getPublishedProductsByIds(ids: string[]): Promise<Product[]> {
    if (ids.length === 0) return [];

    const { data, error } = await supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .in('id', ids)
      .eq('is_published', true);

    if (error) {
      console.error('Unable to refresh cart products', error.message);
      throw new Error(error.message);
    }

    return ((data ?? []) as unknown as Product[]).map(withDefaultProductType);
  },

  /**
   * Fetches a single published product by its URL slug.
   */
  async getProductBySlug(slug: string): Promise<Product | null> {
    const { data, error } = await supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();

    if (error) {
      console.error('Unable to load product', error.message);
      return null;
    }

    return data ? withDefaultProductType(data as unknown as Product) : null;
  },

  /**
   * Admin: fetches all products, including drafts and unpublished items.
   */
  async getAllProductsAdmin(): Promise<Product[]> {
    const { data, error } = await supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Unable to load admin products', error.message);
      return [];
    }

    return ((data ?? []) as unknown as Product[]).map(withDefaultProductType);
  },

  /**
   * Admin: toggles published status.
   */
  async togglePublishStatus(id: string, isPublished: boolean): Promise<boolean> {
    const { error } = await supabase
      .from('products')
      .update({ is_published: isPublished })
      .eq('id', id);

    if (error) throw new Error(error.message);
    return true;
  },

  /**
   * Admin: checks whether a slug is already used by another product.
   * Used by the simplified product form to auto-generate clean URLs.
   */
  async isSlugTaken(slug: string, excludeId?: string): Promise<boolean> {
    let query = supabase.from('products').select('id').eq('slug', slug);
    if (excludeId) query = query.neq('id', excludeId);

    const { data, error } = await query.limit(1);
    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  },

  /**
   * Admin: creates or updates a product, its gallery and its variants.
   * The product row is written first, then its related records.
   */
  async saveProduct(product: Partial<Product>): Promise<Product> {
    const row = productRow(product);
    let saved: Product;

    if (product.id && UUID_RE.test(product.id)) {
      const { data, error } = await supabase
        .from('products')
        .update(row)
        .eq('id', product.id)
        .select(PRODUCT_SELECT)
        .single();

      if (error) throw new Error(error.message);
      saved = data as unknown as Product;
    } else {
      const { data, error } = await supabase
        .from('products')
        .insert(row)
        .select(PRODUCT_SELECT)
        .single();

      if (error) throw new Error(error.message);
      saved = data as unknown as Product;
    }

    const productId = saved.id;

    // Gallery: reconcile existing rows instead of delete-all/insert-all.
    // This keeps the other images of a product and avoids losing the gallery
    // if a later insert fails.
    const incomingImages = (product.images ?? []).filter((img) => img.image_url);
    const { data: existingImages, error: existingImagesError } = await supabase
      .from('product_images')
      .select('id')
      .eq('product_id', productId);
    if (existingImagesError) throw new Error(existingImagesError.message);

    const existingImageIds = new Set(
      (existingImages ?? []).map((row: { id: string }) => row.id)
    );
    const incomingImageIds = incomingImages
      .map((img) => img.id)
      .filter((imageId): imageId is string => Boolean(imageId && UUID_RE.test(imageId)));

    const imageIdsToDelete = [...existingImageIds].filter(
      (imageId) => !incomingImageIds.includes(imageId)
    );

    if (imageIdsToDelete.length > 0) {
      const { error: deleteImagesError } = await supabase
        .from('product_images')
        .delete()
        .in('id', imageIdsToDelete);
      if (deleteImagesError) throw new Error(deleteImagesError.message);
    }

    for (const [index, img] of incomingImages.entries()) {
      const imageRow = {
        product_id: productId,
        image_url: img.image_url,
        alt_text_en: img.alt_text_en || saved.name_en,
        alt_text_fr: img.alt_text_fr || saved.name_fr,
        display_order: img.display_order ?? index,
        is_primary: img.is_primary ?? index === 0,
      };

      if (img.id && UUID_RE.test(img.id) && existingImageIds.has(img.id)) {
        const { error } = await supabase
          .from('product_images')
          .update(imageRow)
          .eq('id', img.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from('product_images').insert(imageRow);
        if (error) throw new Error(error.message);
      }
    }

    // Variants: delete removed ones, update existing, insert new.
    const incoming = product.variants ?? [];
    const incomingIds = incoming.filter((v) => UUID_RE.test(v.id)).map((v) => v.id);

    const { data: existing, error: existingError } = await supabase
      .from('product_variants')
      .select('id')
      .eq('product_id', productId);
    if (existingError) throw new Error(existingError.message);

    const toDelete = (existing ?? [])
      .map((v: { id: string }) => v.id)
      .filter((variantId: string) => !incomingIds.includes(variantId));
    const existingIds = new Set((existing ?? []).map((v: { id: string }) => v.id));

    if (toDelete.length > 0) {
      const { error: deleteError } = await supabase
        .from('product_variants')
        .delete()
        .in('id', toDelete);
      if (deleteError) throw new Error(deleteError.message);
    }

    for (const variant of incoming) {
      const rowVariant = variantRow(variant, productId);
      if (UUID_RE.test(variant.id) && existingIds.has(variant.id)) {
        const { error } = await supabase
          .from('product_variants')
          .update(rowVariant)
          .eq('id', variant.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from('product_variants').insert(rowVariant);
        if (error) throw new Error(error.message);
      }
    }

    const { data: refreshed, error: refreshError } = await supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('id', productId)
      .single();

    if (refreshError) throw new Error(refreshError.message);
    return refreshed as unknown as Product;
  },

  /**
   * Admin: deletes a product. Related images/variants are removed by the
   * database cascade.
   */
  async deleteProduct(id: string): Promise<boolean> {
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
  },
};
