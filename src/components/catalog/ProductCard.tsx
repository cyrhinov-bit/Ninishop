import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Check, Eye } from 'lucide-react';
import { Product } from '../../types/product';
import { formatCurrency } from '../../utils/currency';
import { isProductLowStock, isProductOutOfStock } from '../../utils/stock';
import { useCart } from '../../context/CartContext';
import dishIcon from '../../../assets/dish.jpeg';
import marketIcon from '../../../assets/market.jpeg';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { i18n, t } = useTranslation();
  const { addItem } = useCart();
  const [addedAnimation, setAddedAnimation] = useState(false);

  const isFrench = i18n.language.startsWith('fr');
  const title = isFrench ? product.name_fr : product.name_en;
  const shortDesc = isFrench ? product.short_desc_fr : product.short_desc_en;
  const productTypeIcon = product.product_type === 'dish' ? dishIcon : marketIcon;

  const primaryImage = product.images?.find((img) => img.is_primary)?.image_url 
    || product.images?.[0]?.image_url 
    || '/placeholder.svg';

  const hasDiscount = product.compare_at_price_cents && product.compare_at_price_cents > product.base_price_cents;
  const isLowStock = isProductLowStock(product);
  const isOutOfStock = isProductOutOfStock(product);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;

    // If product has variants, add the first active variant by default
    const defaultVariant =
      product.variants?.find(
        (v) => v.is_active && (!product.track_inventory || v.stock_quantity > 0)
      ) || product.variants?.[0];
    addItem(product, 1, defaultVariant);

    setAddedAnimation(true);
    setTimeout(() => setAddedAnimation(false), 1500);
  };

  return (
    <div className="group relative bg-white rounded-2xl border border-slate-200 overflow-hidden hover:shadow-xl hover:border-slate-300 transition-all duration-300 flex flex-col h-full">
      
      {/* Product Image Container */}
      <Link to={`/product/${product.slug}`} className="relative block aspect-square bg-slate-100 overflow-hidden">
        <img
          src={primaryImage}
          alt={title}
          loading="lazy"
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 ease-out"
        />

        {/* Badges Container */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10">
          {hasDiscount && (
            <span className="px-2.5 py-1 rounded-md bg-rose-600 text-white text-[11px] font-black uppercase tracking-wider shadow-sm">
              {isFrench ? 'Promo' : 'Sale'}
            </span>
          )}
          {product.is_featured && (
            <span className="px-2.5 py-1 rounded-md bg-amber-500 text-white text-[11px] font-black uppercase tracking-wider shadow-sm">
              {isFrench ? 'En vedette' : 'Featured'}
            </span>
          )}
          {isLowStock && (
            <span className="px-2 py-0.5 rounded-md bg-orange-100 text-orange-800 text-[10px] font-bold border border-orange-200">
              {isFrench ? 'Stock limité' : 'Low stock'}
            </span>
          )}
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
              isOutOfStock
                ? 'bg-slate-800 text-white'
                : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
            }`}
          >
            {isOutOfStock ? t('common.out_of_stock') : t('common.in_stock')}
          </span>
        </div>

        {/* Quick View Hover Overlay Button */}
        <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-4">
          <span className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-white/90 backdrop-blur-sm text-slate-900 text-xs font-bold shadow-lg transform translate-y-2 group-hover:translate-y-0 transition-all">
            <Eye className="w-3.5 h-3.5" />
            <span>{isFrench ? 'Voir détail' : 'Quick View'}</span>
          </span>
        </div>
      </Link>

      {/* Product Information */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Title */}
          <Link to={`/product/${product.slug}`} className="flex min-w-0 items-center gap-2">
            <img
              src={productTypeIcon}
              alt=""
              aria-hidden="true"
              className="h-10 w-10 shrink-0 rounded-full border-2 border-white object-cover shadow-md ring-2 ring-orange-200 motion-reduce:animate-none animate-[spin_6s_linear_infinite]"
            />
            <h4 className="min-w-0 text-sm sm:text-base font-bold text-slate-900 group-hover:text-orange-600 transition-colors line-clamp-1">
              {title}
            </h4>
          </Link>

          {/* Short Description */}
          {shortDesc && (
            <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
              {shortDesc}
            </p>
          )}

          {/* Variants info preview */}
          {product.variants && product.variants.length > 0 && (
            <div className="mt-2 text-[11px] font-medium text-slate-400">
              {product.variants.length} {isFrench ? 'options disponibles' : 'options available'}
            </div>
          )}
        </div>

        {/* Price and Add Button */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-base sm:text-lg font-black text-slate-900">
              {formatCurrency(product.base_price_cents)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-slate-400 line-through">
                {formatCurrency(product.compare_at_price_cents!)}
              </span>
            )}
          </div>

          <button
            onClick={handleQuickAdd}
            disabled={isOutOfStock}
            className={`p-2.5 sm:px-3 sm:py-2 rounded-xl font-bold text-xs flex items-center space-x-1.5 transition-all shadow-sm ${
              isOutOfStock
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : addedAnimation
                ? 'bg-emerald-600 text-white'
                : 'bg-orange-600 hover:bg-orange-700 text-white hover:shadow-orange-600/20'
            }`}
            title={isFrench ? 'Ajouter au panier' : 'Add to Cart'}
          >
            {addedAnimation ? (
              <>
                <Check className="w-4 h-4" />
                <span className="hidden sm:inline">{isFrench ? 'Ajouté' : 'Added'}</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">{isFrench ? 'Ajouter' : 'Add'}</span>
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};
