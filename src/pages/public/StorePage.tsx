import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HeroCarousel } from '../../components/carousel/HeroCarousel';
import { CategoryNav } from '../../components/catalog/CategoryNav';
import { ProductGrid } from '../../components/catalog/ProductGrid';
import { useProducts } from '../../hooks/useProducts';
import { useCategories } from '../../hooks/useCategories';
import { useHeroSlides } from '../../hooks/useHeroSlides';
import { useStoreSettings } from '../../hooks/useStoreSettings';
import { cleanPhoneNumber } from '../../utils/currency';
import { productToHeroSlide } from '../../utils/productSlide';
import { Sparkles, MessageCircle, Loader2 } from 'lucide-react';

export const StorePage: React.FC = () => {
  const { i18n } = useTranslation();
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string | undefined>(undefined);

  const { products, loading: productsLoading } = useProducts(true);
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
        product.is_featured && !manualSlideUrls.has(`/product/${product.slug}`)
    )
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    .map((product, index) => productToHeroSlide(product, index));

  const carouselSlides = [...slides, ...featuredProductSlides];

  return (
    <div className="flex flex-col min-h-screen">
      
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
              <Loader2 className="w-4 h-4 animate-spin text-orange-600" />
              <span>{isFrench ? 'Chargement des catégories...' : 'Loading categories...'}</span>
            </div>
          ) : (
            <CategoryNav
              categories={categories}
              selectedCategorySlug={selectedCategorySlug}
              onSelectCategory={setSelectedCategorySlug}
            />
          )}
        </section>

        {/* 3. Promotional Highlight Banner */}
        <section className="my-4 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-orange-50 via-amber-50 to-orange-100 border border-orange-200/80 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-10 h-10 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm sm:text-base font-extrabold text-slate-900">
                {isFrench ? 'Commandez directement sur WhatsApp' : 'Seamless WhatsApp Ordering'}
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                {isFrench
                  ? 'Ajoutez vos articles au panier et finalisez en 1 clic sans carte bancaire.'
                  : 'Add items to cart and check out instantly on WhatsApp with zero credit card friction.'}
              </p>
            </div>
          </div>

          <a
            href={`https://wa.me/${cleanPhoneNumber(settings.whatsappNumber)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold border border-slate-200 shadow-sm transition"
          >
            <MessageCircle className="w-4 h-4 text-emerald-600" />
            <span>{isFrench ? 'Échanger avec nous' : 'Chat with Us'}</span>
          </a>
        </section>

        {/* 4. Product Catalog (Direct Main Content) */}
        <section>
          {productsLoading ? (
            <div className="py-20 text-center flex flex-col items-center justify-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-orange-600" />
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {isFrench ? 'Chargement du catalogue...' : 'Loading collection...'}
              </p>
            </div>
          ) : (
            <ProductGrid
              products={products}
              selectedCategorySlug={selectedCategorySlug}
            />
          )}
        </section>

      </main>

    </div>
  );
};
