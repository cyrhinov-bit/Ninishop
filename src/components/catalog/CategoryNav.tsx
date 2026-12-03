import React from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutGrid } from 'lucide-react';
import { Category } from '../../types/product';

interface CategoryNavProps {
  categories: Category[];
  selectedCategorySlug?: string;
  onSelectCategory: (slug?: string) => void;
  productType?: 'dish' | 'food_product';
}

export const CategoryNav: React.FC<CategoryNavProps> = ({
  categories,
  selectedCategorySlug,
  onSelectCategory,
  productType,
}) => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');

  return (
    <div className="py-4">
      <div className="flex items-center justify-between mb-3 px-1">
        <h3 className={`text-sm font-extrabold uppercase tracking-wider ${productType === 'dish' ? 'text-cuisine-gold-light' : 'text-slate-500'}`}>
          {isFrench ? 'Catégories Populaires' : 'Browse by Category'}
        </h3>
      </div>

      <div className="flex items-center space-x-2.5 overflow-x-auto pb-2 scrollbar-none no-scrollbar">
        {/* "All" Chip */}
        <button
          onClick={() => onSelectCategory(undefined)}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${
            !selectedCategorySlug
              ? productType === 'dish'
                ? 'bg-cuisine-green-dark text-cuisine-gold-light shadow-md'
                : 'bg-slate-900 text-white shadow-md'
              : productType === 'dish'
                ? 'bg-[#1c4631] text-[#fff4cf] border border-cuisine-gold/40 hover:border-cuisine-gold-light hover:bg-[#24543a]'
                : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:bg-slate-50'
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>{isFrench ? 'Tous les articles' : 'All Products'}</span>
        </button>

        {/* Dynamic Category Chips */}
        {categories
          .filter((cat) => cat.is_active)
          .sort((a, b) => a.display_order - b.display_order)
          .map((cat) => {
            const isSelected = selectedCategorySlug === cat.slug;
            const categoryName = isFrench ? cat.name_fr : cat.name_en;

            return (
              <button
                key={cat.id}
                onClick={() => onSelectCategory(cat.slug)}
                className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${
                  isSelected
                    ? productType === 'dish'
                      ? 'bg-cuisine-wine text-white shadow-md shadow-cuisine-wine/20'
                      : 'bg-orange-600 text-white shadow-md shadow-orange-600/20'
                    : productType === 'dish'
                      ? 'bg-[#1c4631] text-[#fff4cf] border border-cuisine-gold/40 hover:border-cuisine-gold-light hover:bg-[#24543a]'
                      : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span>{categoryName}</span>
                {cat.item_count !== undefined && (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {cat.item_count}
                  </span>
                )}
              </button>
            );
          })}
      </div>
    </div>
  );
};
