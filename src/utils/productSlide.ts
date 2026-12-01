import { HeroSlide, Product } from '../types/product';

const MAX_SUBTITLE_LENGTH = 160;

const toSubtitle = (value?: string): string | undefined => {
  if (!value) return undefined;

  const clean = value.replace(/\s+/g, ' ').trim();
  if (!clean) return undefined;
  if (clean.length <= MAX_SUBTITLE_LENGTH) return clean;

  return `${clean.slice(0, MAX_SUBTITLE_LENGTH - 3).trimEnd()}...`;
};

/**
 * Turns a featured product into a hero slide. The admin does not need to
 * create a separate banner: the product's primary image, bilingual name and
 * short description are reused, and the CTA opens the product page.
 */
export function productToHeroSlide(product: Product, index = 0): HeroSlide {
  const primaryImage =
    product.images?.find((image) => image.is_primary)?.image_url ||
    product.images?.[0]?.image_url ||
    '/placeholder.svg';

  return {
    id: `product-${product.id}`,
    title_en: product.name_en,
    title_fr: product.name_fr,
    subtitle_en:
      toSubtitle(product.short_desc_en || product.desc_en) ?? 'Discover this product',
    subtitle_fr:
      toSubtitle(product.short_desc_fr || product.desc_fr) ?? 'Découvrez ce produit',
    image_url: primaryImage,
    button_text_en: 'View product',
    button_text_fr: 'Voir le produit',
    button_url: `/product/${product.slug}`,
    link_type: 'internal',
    display_order: 1000 + index,
    is_active: true,
    source: 'product',
  };
}
