import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HeroCarousel } from '../../components/carousel/HeroCarousel';
import { CategoryNav } from '../../components/catalog/CategoryNav';
import { ProductGrid } from '../../components/catalog/ProductGrid';
import { useProducts } from '../../hooks/useProducts';
import { useCategories } from '../../hooks/useCategories';
import { useHeroSlides } from '../../hooks/useHeroSlides';
import { useStoreSettings } from '../../hooks/useStoreSettings';
import { productToHeroSlide } from '../../utils/productSlide';
import { Loader2 } from 'lucide-react';
import { Product } from '../../types/product';

interface StorePageProps {
  productType: Product['product_type'];
}

export const StorePage: React.FC<StorePageProps> = ({ productType }) => {
  const { i18n } = useTranslation();
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string | undefined>(undefined);
  const [searchQuery, setSearchQuery] = useState('');

  const { products, loading: productsLoading, error: productsError } = useProducts(true);
  const { categories, loading: categoriesLoading } = useCategories(true);
  const { slides, loading: slidesLoading } = useHeroSlides(true);
  const { settings } = useStoreSettings();

  const isFrench = i18n.language.startsWith('fr');

  // Curated banners come first; featured products are appended automatically.
  // A manual banner that already points to a product avoids a duplicate slide.
  const manualSlideUrls = new Set(
    slides
      .map((slide) => slide.button_url?.replace(/\/$/, ''))
      .filter((url): url is string => Boolean(url))
  );

  const featuredProductSlides = products
    .filter(
      (product) =>
        product.product_type === productType &&
        product.is_featured &&
        !manualSlideUrls.has(`/product/${product.slug}`)
    )
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    .map((product, index) => productToHeroSlide(product, index));

  const carouselSlides = [...slides, ...featuredProductSlides];

  return (
    <div
      className={`flex flex-col min-h-screen ${
        productType === 'dish'
          ? 'bg-[linear-gradient(135deg,#102e20_0%,#173d2a_55%,#54101a_100%)] text-[#fff4cf]'
          : 'bg-slate-50'
      }`}
    >
      
      {/* 1. Hero Carousel (Top of the store directly below Header) */}
      {!slidesLoading && carouselSlides.length > 0 && (
        <section className="w-full">
          <HeroCarousel
            slides={carouselSlides}
            autoplayInterval={settings.carouselAutoplay ? settings.carouselIntervalMs : 0}
          />
        </section>
      )}

      {/* Main Store Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1">
        
        {/* 2. Categories Navigation Chips */}
        <section className="pt-2">
          {categoriesLoading ? (
            <div className="flex items-center space-x-2 py-4 text-xs text-slate-400">
              <Loader2 className={`w-4 h-4 animate-spin ${productType === 'dish' ? 'text-cuisine-gold' : 'text-orange-600'}`} />
              <span>{isFrench ? 'Chargement des catégories...' : 'Loading categories...'}</span>
            </div>
          ) : (
            <CategoryNav
              categories={categories}
              selectedCategorySlug={selectedCategorySlug}
              onSelectCategory={setSelectedCategorySlug}
              productType={productType}
            />
          )}
        </section>

        {/* Product Catalog */}
        <section>
          {productsLoading ? (
            <div className="py-20 text-center flex flex-col items-center justify-center space-y-3">
              <Loader2 className={`w-8 h-8 animate-spin ${productType === 'dish' ? 'text-cuisine-gold' : 'text-orange-600'}`} />
              <p className={`text-xs font-bold uppercase tracking-wider ${productType === 'dish' ? 'text-cuisine-gold-light' : 'text-slate-500'}`}>
                {isFrench ? 'Chargement du catalogue...' : 'Loading collection...'}
              </p>
            </div>
          ) : productsError ? (
            <div className="py-12 text-center" role="alert">
              <p className="text-sm font-bold text-rose-700">
                {isFrench
                  ? 'Impossible de charger le catalogue. Réessayez plus tard.'
                  : 'Unable to load the catalog. Please try again later.'}
              </p>
            </div>
          ) : (
            <ProductGrid
              products={products}
              productType={productType}
              selectedCategorySlug={selectedCategorySlug}
              searchFilter={searchQuery}
              onSearchChange={setSearchQuery}
            />
          )}
        </section>

      </main>

    </div>
  );
};
