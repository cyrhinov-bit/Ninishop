import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { 
  Trash2, 
  Plus, 
  Minus, 
  ArrowLeft, 
  ShoppingBag, 
  CreditCard,
  ShieldCheck,
  AlertCircle
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { formatCurrency } from '../../utils/currency';

export const CartPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const {
    items,
    updateQuantity,
    removeItem,
    clearCart,
    subtotalCents,
    totalItemsCount,
    hasUnavailableItems,
    getItemAvailability,
    refreshAvailability,
  } = useCart();

  const isFrench = i18n.language.startsWith('fr');

  // A saved cart may contain items that went out of stock since they were added.
  useEffect(() => {
    refreshAvailability();
  }, [refreshAvailability]);

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center flex-1">
        <div className="w-20 h-20 rounded-3xl bg-slate-100 flex items-center justify-center text-slate-400 mx-auto mb-6">
          <ShoppingBag className="w-10 h-10" />
        </div>
        <h2 className="text-2xl font-black text-slate-900 mb-2">
          {t('cart.empty')}
        </h2>
        <p className="text-sm text-slate-500 mb-8 max-w-sm mx-auto">
          {isFrench
            ? 'Votre panier est actuellement vide. Découvrez notre collection et ajoutez vos articles favoris.'
            : 'Your shopping cart is currently empty. Explore our catalog and pick your favorite items.'}
        </p>
        <Link
          to="/"
          className="inline-flex items-center space-x-2 px-6 py-3.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm shadow-md transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('cart.empty_cta')}</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
      
      {/* Title & Back */}
      <div className="flex items-center justify-between pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {t('cart.title')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {totalItemsCount} {totalItemsCount > 1 ? t('cart.items_count_plural', { count: totalItemsCount }) : t('cart.items_count', { count: totalItemsCount })}
          </p>
        </div>
        <button
          onClick={clearCart}
          className="text-xs font-bold text-slate-400 hover:text-rose-600 transition"
        >
          {isFrench ? 'Vider le panier' : 'Clear cart'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 pt-8">
        
        {/* Left: Cart Items List */}
        <div className="lg:col-span-2 space-y-4">
          {items.map((item) => {
            const title = isFrench ? item.product.name_fr : item.product.name_en;
            const variantText = item.variant
              ? `${item.variant.option_type}: ${isFrench ? item.variant.option_value_fr : item.variant.option_value_en}`
              : null;
            const image = item.variant?.image_url || item.product.images?.[0]?.image_url;
            const { maxQuantity, isUnavailable, exceedsStock } = getItemAvailability(item);

            return (
              <div
                key={item.id}
                className={`bg-white rounded-2xl border p-4 sm:p-5 flex items-center gap-4 sm:gap-6 shadow-sm ${
                  isUnavailable || exceedsStock ? 'border-rose-300' : 'border-slate-200'
                }`}
              >
                {/* Thumbnail */}
                <div className="w-20 h-20 sm:w-24 sm:h-24 bg-slate-100 rounded-xl overflow-hidden shrink-0 border border-slate-100">
                  <img
                    src={image}
                    alt={title}
                    className="w-full h-full object-cover object-center"
                  />
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <Link
                    to={`/product/${item.product.slug}`}
                    className="text-sm sm:text-base font-bold text-slate-900 hover:text-orange-600 transition line-clamp-1"
                  >
                    {title}
                  </Link>

                  {variantText && (
                    <p className="text-xs font-medium text-slate-500 mt-0.5">
                      {variantText}
                    </p>
                  )}

                  <div className="text-sm font-black text-slate-900 mt-2">
                    {formatCurrency(item.unitPriceCents)}
                  </div>

                  {isUnavailable && (
                    <p className="flex items-center gap-1 text-xs font-bold text-rose-600 mt-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {item.product.product_type === 'dish'
                          ? isFrench ? 'Ce repas n’est plus disponible. Retirez-le pour commander.' : 'This dish is no longer available. Remove it to order.'
                          : isFrench ? 'Rupture de stock. Retirez cet article pour commander.' : 'Out of stock. Remove this item to order.'}
                      </span>
                    </p>
                  )}

                  {exceedsStock && (
                    <p className="flex items-center gap-1 text-xs font-bold text-rose-600 mt-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {isFrench
                          ? `Seulement ${maxQuantity} disponible(s). Réduisez la quantité.`
                          : `Only ${maxQuantity} available. Please reduce the quantity.`}
                      </span>
                    </p>
                  )}
                </div>

                {/* Quantity Controls */}
                <div className="flex flex-col items-end justify-between self-stretch">
                  <button
                    onClick={() => removeItem(item.id)}
                    className="text-slate-400 hover:text-rose-600 transition p-1"
                    title={t('cart.remove')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <div className="flex items-center border border-slate-200 rounded-lg bg-slate-50">
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      className="p-1.5 text-slate-600 hover:text-slate-900"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center text-xs font-bold text-slate-900">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      disabled={item.quantity >= maxQuantity}
                      className="p-1.5 text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

              </div>
            );
          })}

          <div className="pt-2">
            <Link
              to="/"
              className="inline-flex items-center space-x-2 text-xs font-bold text-slate-500 hover:text-orange-600 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isFrench ? 'Continuer mes achats' : 'Continue shopping'}</span>
            </Link>
          </div>
        </div>

        {/* Right: Order Summary Card */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6 sticky top-28">
            <h2 className="text-lg font-black text-slate-900 tracking-tight">
              {isFrench ? 'Récapitulatif de Commande' : 'Order Summary'}
            </h2>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>{t('common.subtotal')}</span>
                <span className="font-bold text-slate-900">{formatCurrency(subtotalCents)}</span>
              </div>

              <div className="flex justify-between text-slate-600">
                <span>{t('common.shipping')}</span>
                <span className="text-xs font-semibold text-emerald-600">
                  {t('common.to_be_confirmed')}
                </span>
              </div>

              <div className="flex justify-between text-slate-600">
                <span>Taxes (US)</span>
                <span className="text-xs font-semibold text-slate-500">
                  {t('common.to_be_confirmed')}
                </span>
              </div>

              <div className="border-t border-slate-200 pt-3 flex justify-between items-baseline">
                <div>
                  <span className="text-base font-black text-slate-900">{t('common.total')}</span>
                  <span className="block text-[10px] text-slate-400">
                    {isFrench ? 'Montant estimé hors frais' : 'Estimated amount'}
                  </span>
                </div>
                <span className="text-2xl font-black text-orange-600">
                  {formatCurrency(subtotalCents)}
                </span>
              </div>
            </div>

            {/* Checkout Button */}
            <div className="space-y-3">
              {hasUnavailableItems && (
                <p className="text-xs font-bold text-rose-600 text-center">
                  {isFrench
                    ? 'Certains articles ne sont plus disponibles. Corrigez votre panier pour continuer.'
                    : 'Some items are no longer available. Update your cart to continue.'}
                </p>
              )}
              <button
                onClick={() => navigate('/checkout')}
                disabled={hasUnavailableItems}
                className="w-full py-4 px-6 rounded-2xl font-black text-sm flex items-center justify-center space-x-2 bg-orange-600 hover:bg-orange-700 text-white shadow-lg hover:shadow-orange-600/30 transition transform hover:-translate-y-0.5 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none disabled:cursor-not-allowed disabled:transform-none"
              >
                <CreditCard className="w-5 h-5" />
                <span>{t('cart.checkout_btn')}</span>
              </button>

              <div className="flex items-center justify-center space-x-2 text-[11px] text-slate-500 text-center">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  {isFrench
                    ? 'Paiement sécurisé par carte bancaire (Stripe)'
                    : 'Secure card payment (Stripe)'}
                </span>
              </div>
            </div>

          </div>
        </div>

      </div>

    </div>
  );
};
