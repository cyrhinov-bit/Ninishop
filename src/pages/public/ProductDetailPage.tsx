import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { 
  ArrowLeft, 
  Plus, 
  Minus, 
  ShoppingBag, 
  CreditCard,
  Truck, 
  RotateCcw, 
  ShieldCheck, 
  Check,
  Loader2
} from 'lucide-react';
import { productService } from '../../services/productService';
import { formatCurrency } from '../../utils/currency';
import { useCart } from '../../context/CartContext';
import { Product, ProductVariant } from '../../types/product';
import { getMaxOrderableQuantity, isProductOutOfStock, isVariantOutOfStock } from '../../utils/stock';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const { addItem, getCartQuantity } = useCart();

  const isFrench = i18n.language.startsWith('fr');

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | undefined>(undefined);
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [addedSuccess, setAddedSuccess] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    async function loadProduct() {
      if (!slug) return;
      setLoading(true);
      try {
        const data = await productService.getProductBySlug(slug);
        if (isMounted) {
          setProduct(data);
          if (data) {
            const defaultVar =
              data.variants?.find(
                (v) => v.is_active && (!data.track_inventory || v.stock_quantity > 0)
              ) || data.variants?.[0];
            setSelectedVariant(defaultVar);
            setSelectedImage(data.images?.[0]?.image_url || '');
          }
        }
      } catch (e) {
        console.error('Error fetching product', e);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadProduct();
    return () => {
      isMounted = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="py-24 text-center flex flex-col items-center justify-center space-y-3 flex-1">
        <Loader2 className="w-8 h-8 animate-spin text-orange-600" />
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
          {isFrench ? 'Chargement du produit...' : 'Loading product details...'}
        </p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center flex-1">
        <h2 className="text-2xl font-bold text-slate-900 mb-2">
          {isFrench ? 'Produit introuvable' : 'Product Not Found'}
        </h2>
        <p className="text-slate-600 mb-6">
          {isFrench
            ? 'Ce produit n’existe pas ou a été retiré.'
            : 'The product you are looking for does not exist or has been removed.'}
        </p>
        <Link
          to="/"
          className="inline-flex items-center space-x-2 px-6 py-3 rounded-xl bg-orange-600 text-white font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isFrench ? 'Retour à la boutique' : 'Back to shop'}</span>
        </Link>
      </div>
    );
  }

  const title = isFrench ? product.name_fr : product.name_en;
  const shortDesc = isFrench ? product.short_desc_fr : product.short_desc_en;
  const longDesc = isFrench ? product.desc_fr : product.desc_en;

  const currentPrice = selectedVariant?.price_override_cents ?? product.base_price_cents;
  const hasDiscount = product.compare_at_price_cents && product.compare_at_price_cents > currentPrice;
  const isOutOfStock =
    isProductOutOfStock(product) || isVariantOutOfStock(product, selectedVariant);
  const hasVariants = (product.variants?.length ?? 0) > 0;
  const inCartQuantity = getCartQuantity(product.id, selectedVariant?.id);
  // What can still be added, given the stock and what is already in the cart.
  const remainingQuantity = Math.max(
    0,
    getMaxOrderableQuantity(product, selectedVariant) - inCartQuantity
  );
  const isCartLimitReached = !isOutOfStock && remainingQuantity === 0;
  const canAddToCart =
    !isOutOfStock && remainingQuantity > 0 && (!hasVariants || Boolean(selectedVariant));
  const orderQuantity = Math.max(1, Math.min(quantity, remainingQuantity));

  const handleAddToCart = () => {
    if (!canAddToCart) return;
    if (!addItem(product, orderQuantity, selectedVariant)) return;
    setQuantity(1);
    setAddedSuccess(true);
    setTimeout(() => setAddedSuccess(false), 2000);
  };

  const handleBuyNow = () => {
    if (!canAddToCart) return;
    if (!addItem(product, orderQuantity, selectedVariant)) return;
    navigate('/checkout');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
      
      {/* Back button */}
      <div className="mb-6">
        <Link
          to="/"
          className="inline-flex items-center space-x-2 text-xs font-bold text-slate-500 hover:text-orange-600 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isFrench ? 'Retour aux produits' : 'Back to products'}</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-sm">
        
        {/* Left: Product Images Gallery */}
        <div className="space-y-4">
          <div className="aspect-square bg-slate-100 rounded-2xl overflow-hidden border border-slate-200">
            <img
              src={selectedImage || product.images?.[0]?.image_url}
              alt={title}
              className="w-full h-full object-cover object-center"
            />
          </div>

          {/* Thumbnails */}
          {product.images && product.images.length > 1 && (
            <div className="flex items-center space-x-3 overflow-x-auto pb-2">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  onClick={() => setSelectedImage(img.image_url)}
                  className={`w-20 h-20 rounded-xl overflow-hidden border-2 transition shrink-0 ${
                    selectedImage === img.image_url
                      ? 'border-orange-600 scale-105'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <img
                    src={img.image_url}
                    alt={img.alt_text_en || title}
                    className="w-full h-full object-cover object-center"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Details & Purchase Form */}
        <div className="flex flex-col justify-between">
          <div className="space-y-6">
            
            {/* Header info */}
            <div>
              <div className="flex items-center space-x-2 mb-2">
                <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-extrabold uppercase tracking-wider">
                  SKU: {selectedVariant?.sku || product.sku}
                </span>
                {product.is_featured && (
                  <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-800 text-xs font-extrabold uppercase tracking-wider">
                    Featured
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 tracking-tight">
                {title}
              </h1>

              {shortDesc && (
                <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                  {shortDesc}
                </p>
              )}
            </div>

            {/* Price section */}
            <div className="flex items-baseline space-x-3 p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-3xl font-black text-slate-900">
                {formatCurrency(currentPrice)}
              </span>
              {hasDiscount && (
                <span className="text-base text-slate-400 line-through">
                  {formatCurrency(product.compare_at_price_cents!)}
                </span>
              )}
            </div>

            {/* Variants Selector */}
            {product.variants && product.variants.length > 0 && (
              <div className="space-y-3">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-700">
                  {product.variants[0].option_type}:{' '}
                  <span className="font-semibold text-orange-600">
                    {isFrench
                      ? selectedVariant?.option_value_fr
                      : selectedVariant?.option_value_en}
                  </span>
                </label>
                <div className="flex flex-wrap gap-2.5">
                  {product.variants.map((v) => {
                    const isSelected = selectedVariant?.id === v.id;
                    const variantOutOfStock = isVariantOutOfStock(product, v);
                    const value = isFrench ? v.option_value_fr : v.option_value_en;

                    return (
                      <button
                        key={v.id}
                        onClick={() => {
                          setSelectedVariant(v);
                          setQuantity(1);
                        }}
                        disabled={variantOutOfStock}
                        className={`px-4 py-2.5 rounded-xl text-xs font-bold border transition ${
                          variantOutOfStock
                            ? 'border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed line-through'
                            : isSelected
                              ? 'border-orange-600 bg-orange-50 text-orange-700 shadow-sm'
                              : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        {value}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity Selector */}
            <div className="space-y-3">
              <label className="block text-xs font-black uppercase tracking-wider text-slate-700">
                {isFrench ? 'Quantité' : 'Quantity'}
              </label>
              <div className="flex items-center space-x-3">
                <div className="flex items-center border border-slate-200 rounded-xl bg-white shadow-sm">
                  <button
                    onClick={() => setQuantity(Math.max(1, orderQuantity - 1))}
                    disabled={!canAddToCart || orderQuantity <= 1}
                    className="p-2.5 text-slate-600 hover:text-slate-900 disabled:opacity-30"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-12 text-center font-bold text-sm text-slate-900">
                    {orderQuantity}
                  </span>
                  <button
                    onClick={() => setQuantity(Math.min(remainingQuantity, orderQuantity + 1))}
                    disabled={!canAddToCart || orderQuantity >= remainingQuantity}
                    className="p-2.5 text-slate-600 hover:text-slate-900 disabled:opacity-30"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <span className="text-xs text-slate-500 font-medium">
                  {product.track_inventory ? (
                    (selectedVariant ?? product).stock_quantity > 0 ? (
                      isFrench ? (
                        `${(selectedVariant ?? product).stock_quantity} pièces en stock`
                      ) : (
                        `${(selectedVariant ?? product).stock_quantity} units available`
                      )
                    ) : isFrench ? (
                      'Rupture temporaire'
                    ) : (
                      'Out of stock'
                    )
                  ) : product.is_in_stock ? (
                    isFrench ? (
                      'En stock'
                    ) : (
                      'In stock'
                    )
                  ) : isFrench ? (
                    'Rupture de stock'
                  ) : (
                    'Out of stock'
                  )}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3 pt-4">
              <button
                onClick={handleAddToCart}
                disabled={!canAddToCart}
                className={`w-full py-4 px-6 rounded-2xl font-black text-sm flex items-center justify-center space-x-2 transition shadow-md ${
                  addedSuccess
                    ? 'bg-emerald-600 text-white'
                    : !canAddToCart
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed shadow-none'
                    : 'bg-orange-600 hover:bg-orange-700 text-white hover:shadow-orange-600/30'
                }`}
              >
                {addedSuccess ? (
                  <>
                    <Check className="w-5 h-5" />
                    <span>{isFrench ? 'Ajouté au panier !' : 'Added to Cart!'}</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-5 h-5" />
                    <span>
                      {isOutOfStock
                        ? product.product_type === 'dish'
                          ? isFrench ? 'Indisponible' : 'Unavailable'
                          : isFrench ? 'Rupture de stock' : 'Out of stock'
                        : isCartLimitReached
                        ? isFrench ? 'Quantité maximale déjà dans le panier' : 'Maximum quantity already in cart'
                        : isFrench ? 'Ajouter au Panier' : 'Add to Cart'}
                    </span>
                  </>
                )}
              </button>

              <button
                onClick={handleBuyNow}
                disabled={!canAddToCart}
                className="w-full py-3.5 px-6 rounded-2xl font-black text-sm flex items-center justify-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white transition shadow-md disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed disabled:shadow-none"
              >
                <CreditCard className="w-5 h-5" />
                <span>{isFrench ? 'Acheter maintenant' : 'Buy now'}</span>
              </button>
            </div>

            {/* Delivery & Guarantees info list */}
            <div className="border-t border-slate-200 pt-6 space-y-3 text-xs text-slate-600">
              <div className="flex items-center space-x-2.5">
                <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {isFrench
                    ? 'Expédition rapide aux USA sous 3 à 5 jours ouvrés'
                    : 'Fast shipping across the USA within 3-5 business days'}
                </span>
              </div>
              <div className="flex items-center space-x-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                <span>
                  {isFrench
                    ? 'Zéro frais caché : confirmation personnalisée avant expédition'
                    : 'No hidden fees: personal confirmation before dispatch'}
                </span>
              </div>
              <div className="flex items-center space-x-2.5">
                <RotateCcw className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  {isFrench
                    ? 'Retours sous 14 jours en cas de non-conformité'
                    : '14-day hassle-free return support'}
                </span>
              </div>
            </div>

          </div>

          {/* Long Detailed Description */}
          {longDesc && (
            <div className="mt-8 pt-6 border-t border-slate-200">
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 mb-2">
                {isFrench ? 'Description Détaillée' : 'Product Details'}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {longDesc}
              </p>
            </div>
          )}

        </div>

      </div>

    </div>
  );
};
