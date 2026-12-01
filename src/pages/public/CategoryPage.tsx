import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { CategoryNav } from '../../components/catalog/CategoryNav';
import { ProductGrid } from '../../components/catalog/ProductGrid';
import { useProducts } from '../../hooks/useProducts';
import { useCategories } from '../../hooks/useCategories';

export const CategoryPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { i18n } = useTranslation();

  const { products, loading: productsLoading } = useProducts(true);
  const { categories, loading: categoriesLoading } = useCategories(true);

  const isFrench = i18n.language.startsWith('fr');
  const currentCategory = categories.find((cat) => cat.slug === slug);

  const categoryName = currentCategory
    ? isFrench
      ? currentCategory.name_fr
      : currentCategory.name_en
    : slug;

  const categoryDesc = currentCategory
    ? isFrench
      ? currentCategory.description_fr
      : currentCategory.description_en
    : '';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
      {/* Breadcrumb / Back button */}
      <div className="mb-4">
        <Link
          to="/"
          className="inline-flex items-center space-x-2 text-xs font-bold text-slate-500 hover:text-orange-600 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isFrench ? 'Retour à tous les produits' : 'Back to all products'}</span>
        </Link>
      </div>

      {/* Category Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 mb-6 shadow-sm">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          {categoryName}
        </h1>
        {categoryDesc && (
          <p className="text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
            {categoryDesc}
          </p>
        )}
      </div>

      {/* Categories chips navigation */}
      {!categoriesLoading && (
        <CategoryNav
          categories={categories}
          selectedCategorySlug={slug}
          onSelectCategory={(newSlug) => {
            if (newSlug) {
              window.location.href = `/category/${newSlug}`;
            } else {
              window.location.href = '/';
            }
          }}
        />
      )}

      {/* Filtered Products */}
      {productsLoading ? (
        <div className="py-20 text-center flex flex-col items-center justify-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-orange-600" />
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {isFrench ? 'Chargement des produits...' : 'Loading products...'}
          </p>
        </div>
      ) : (
        <ProductGrid
          products={products}
          selectedCategorySlug={slug}
        />
      )}
    </div>
  );
};
