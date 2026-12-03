import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpDown, PackageX, Search } from 'lucide-react';
import { Product } from '../../types/product';
import { ProductCard } from './ProductCard';

interface ProductGridProps {
  products: Product[];
  productType?: Product['product_type'];
  selectedCategorySlug?: string;
  searchFilter?: string;
  onSearchChange?: (query: string) => void;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'newest';

export const ProductGrid: React.FC<ProductGridProps> = ({
  products,
  productType,
  selectedCategorySlug,
  searchFilter = '',
  onSearchChange,
}) => {
  const { i18n } = useTranslation();
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const isFrench = i18n.language.startsWith('fr');

  // Filter and sort products
  const filteredAndSortedProducts = useMemo(() => {
    let result = products.filter((p) => p.is_published);

    if (productType) {
      result = result.filter((product) => product.product_type === productType);
    }

    // Filter by Category
    if (selectedCategorySlug) {
      result = result.filter(
        (p) => p.category?.slug === selectedCategorySlug || p.category_id === selectedCategorySlug
      );
    }

    // Filter by Search Query
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase().trim();
      result = result.filter(
        (p) =>
          p.name_en.toLowerCase().includes(q) ||
          p.name_fr.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.short_desc_en?.toLowerCase().includes(q) ||
          p.short_desc_fr?.toLowerCase().includes(q)
      );
    }

    // Sort
    switch (sortBy) {
      case 'price-asc':
        result.sort((a, b) => a.base_price_cents - b.base_price_cents);
        break;
      case 'price-desc':
        result.sort((a, b) => b.base_price_cents - a.base_price_cents);
        break;
      case 'newest':
        result.sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        break;
      case 'featured':
      default:
        result.sort((a, b) => (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0));
        break;
    }

    return result;
  }, [products, productType, selectedCategorySlug, searchFilter, sortBy]);

  return (
    <div id="catalog-section" className="py-6 scroll-mt-24">
      
      {/* Control Bar: Items Count & Sorting */}
      <div className={`flex flex-col sm:flex-row sm:items-end justify-between pb-6 gap-4 ${productType === 'dish' ? 'border-b border-cuisine-gold/40' : 'border-b border-slate-200'}`}>
        <div>
          <h2 className={`text-xl sm:text-2xl font-black tracking-tight ${productType === 'dish' ? 'text-cuisine-gold-light' : 'text-slate-900'}`}>
            {productType === 'dish'
              ? isFrench ? 'Nos plats à commander' : 'Dishes to order'
              : productType === 'food_product'
                ? isFrench ? 'Marché Africain' : 'African Market'
                : isFrench ? 'Catalogue des Produits' : 'Curated Catalog'}
          </h2>
          <p className={`text-xs sm:text-sm mt-0.5 ${productType === 'dish' ? 'text-[#d9c99a]' : 'text-slate-500'}`}>
            {filteredAndSortedProducts.length} {isFrench ? 'articles disponibles' : 'items available'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          {onSearchChange && (
            <label className="relative block sm:w-64">
              <span className="sr-only">
                {productType === 'dish'
                  ? isFrench ? 'Rechercher des plats' : 'Search dishes'
                  : isFrench ? 'Rechercher des produits' : 'Search products'}
              </span>
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchFilter}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder={productType === 'dish'
                  ? isFrench ? 'Rechercher un plat...' : 'Search dishes...'
                  : isFrench ? 'Rechercher un produit...' : 'Search products...'}
                className={`w-full rounded-xl border py-2 pl-9 pr-3 text-sm shadow-sm outline-none transition ${
                  productType === 'dish'
                    ? 'border-cuisine-gold/50 bg-[#173d2a] text-[#fff4cf] placeholder:text-[#d9c99a] focus:border-cuisine-gold-light focus:ring-2 focus:ring-cuisine-gold-light/30'
                    : 'border-slate-200 bg-white text-slate-900 focus:border-orange-500 focus:ring-2 focus:ring-orange-200'
                }`}
              />
            </label>
          )}
          <div className={`flex items-center space-x-2 px-3 py-2 rounded-xl border text-xs font-semibold shadow-sm ${
            productType === 'dish'
              ? 'border-cuisine-gold/50 bg-[#173d2a] text-[#fff4cf]'
              : 'border-slate-200 bg-white text-slate-700'
          }`}>
            <ArrowUpDown className={`w-3.5 h-3.5 ${productType === 'dish' ? 'text-cuisine-gold-light' : 'text-slate-400'}`} />
            <span>{isFrench ? 'Trier par :' : 'Sort by:'}</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className={`bg-transparent font-bold focus:outline-none cursor-pointer ${productType === 'dish' ? 'text-[#fff4cf]' : 'text-slate-900'}`}
            >
              <option value="featured">{isFrench ? 'Mis en avant' : 'Featured'}</option>
              <option value="price-asc">{isFrench ? 'Prix : Moins cher' : 'Price: Low to High'}</option>
              <option value="price-desc">{isFrench ? 'Prix : Plus cher' : 'Price: High to Low'}</option>
              <option value="newest">{isFrench ? 'Nouveautés' : 'Newest'}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredAndSortedProducts.length === 0 ? (
        <div className="py-16 text-center max-w-md mx-auto">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
            <PackageX className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">
            {productType === 'dish'
              ? isFrench ? 'Aucun plat trouvé' : 'No dishes found'
              : isFrench ? 'Aucun produit trouvé' : 'No products found'}
          </h3>
          <p className="text-sm text-slate-500 mt-1">
            {isFrench
              ? 'Essayez de réinitialiser vos filtres ou de chercher un autre mot-clé.'
              : 'Try clearing your filters or searching for different keywords.'}
          </p>
        </div>
      ) : (
        /* Responsive Product Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 pt-6">
          {filteredAndSortedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

    </div>
  );
};
