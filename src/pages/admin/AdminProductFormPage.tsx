import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Image as ImageIcon,
  Library,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { MediaPickerModal } from '../../components/admin/MediaPickerModal';
import { productService } from '../../services/productService';
import { useCategories } from '../../hooks/useCategories';
import { Product, ProductVariant } from '../../types/product';
import { getErrorMessage } from '../../utils/errors';
import { generateSku, slugify } from '../../utils/slug';

/**
 * Product cards display a short description: derive it from the optional
 * description so the admin only has to write one text per language.
 */
const toShortDescription = (value: string): string => {
  const clean = value.replace(/\s+/g, ' ').trim();
  if (clean.length <= 160) return clean;
  return `${clean.slice(0, 157).trimEnd()}...`;
};

export const AdminProductFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const { categories } = useCategories(false);

  const isFrench = i18n.language.startsWith('fr');
  const isEditing = Boolean(id);

  const [formData, setFormData] = useState<Partial<Product>>({
    product_type: 'food_product',
    name_en: '',
    name_fr: '',
    desc_en: '',
    desc_fr: '',
    base_price_cents: 2900, // $29.00
    stock_quantity: 10,
    track_inventory: false,
    is_in_stock: true,
    low_stock_threshold: 5,
    weight: null,
    weight_unit: 'lb',
    is_featured: false,
    is_published: true,
    images: [],
    variants: [],
  });

  const [imageUrlInput, setImageUrlInput] = useState('');
  const [isMediaPickerOpen, setIsMediaPickerOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    let cancelled = false;
    (async () => {
      try {
        const list = await productService.getAllProductsAdmin();
        if (cancelled) return;

        const found = list.find((product) => product.id === id);
        if (!found) {
          setSaveError(isFrench ? 'Article introuvable.' : 'Product not found.');
          return;
        }

        setFormData({
          ...found,
          product_type: found.product_type ?? 'food_product',
          // The simplified form only exposes one description per language.
          desc_en: found.desc_en || found.short_desc_en || '',
          desc_fr: found.desc_fr || found.short_desc_fr || '',
          variants: found.variants ?? [],
        });

        const primary = found.images?.find((img) => img.is_primary) ?? found.images?.[0];
        if (primary?.image_url) setImageUrlInput(primary.image_url);
      } catch (err) {
        if (!cancelled) {
          setSaveError(
            getErrorMessage(
              err,
              isFrench ? 'Impossible de charger l’article.' : 'Unable to load the product.'
            )
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleAddVariant = () => {
    const newVariant: ProductVariant = {
      id: `var-${Date.now()}`,
      product_id: id || '',
      sku: `${formData.sku || generateSku(formData.name_en || 'NINI')}-${(formData.variants?.length || 0) + 1}`,
      option_type: 'Size',
      option_value_en: 'Medium',
      option_value_fr: 'Moyen',
      stock_quantity: 10,
      is_active: true,
    };

    setFormData((prev) => ({
      ...prev,
      variants: [...(prev.variants || []), newVariant],
    }));
  };

  const updateVariant = (index: number, patch: Partial<ProductVariant>) => {
    setFormData((prev) => {
      const variants = [...(prev.variants || [])];
      variants[index] = { ...variants[index], ...patch };
      return { ...prev, variants };
    });
  };

  const handleRemoveVariant = (variantId: string) => {
    setFormData((prev) => ({
      ...prev,
      variants: prev.variants?.filter((variant) => variant.id !== variantId),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSubmitting(true);

    try {
      const nameEn = (formData.name_en || '').trim();
      const nameFr = (formData.name_fr || '').trim();

      if (!nameEn || !nameFr) {
        throw new Error(
          isFrench
            ? 'Le nom de l’article est obligatoire en anglais et en français.'
            : 'The product name is required in both English and French.'
        );
      }

      const priceCents = formData.base_price_cents ?? 0;
      if (priceCents <= 0) {
        throw new Error(
          isFrench ? 'Le prix doit être supérieur à 0.' : 'The price must be greater than 0.'
        );
      }

      const descEn = (formData.desc_en || '').trim();
      const descFr = (formData.desc_fr || '').trim();

      // Clean URL: reuse the existing slug when editing, otherwise derive it
      // from the English name and make it unique.
      let slug = (formData.slug || '').trim() || slugify(nameEn);
      if (!slug) slug = `product-${Date.now()}`;

      if (await productService.isSlugTaken(slug, id)) {
        if (isEditing) {
          throw new Error(
            isFrench
              ? `Le slug « ${slug} » est déjà utilisé par un autre article.`
              : `The slug "${slug}" is already used by another product.`
          );
        }
        slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
      }

      const sku = (formData.sku || '').trim() || generateSku(nameEn);

      // Preserve the rest of the gallery: the simplified form only edits the
      // primary visual. Removing it drops the primary but keeps the others.
      const existingImages = formData.images ?? [];
      const primaryIndex = Math.max(
        0,
        existingImages.findIndex((img) => img.is_primary)
      );
      const primaryImage = existingImages[primaryIndex];
      const trimmedUrl = imageUrlInput.trim();

      let nextImages: Product['images'] = existingImages;
      if (!trimmedUrl) {
        nextImages = primaryImage
          ? existingImages.filter((_, index) => index !== primaryIndex)
          : [];
      } else if (!primaryImage || primaryImage.image_url !== trimmedUrl) {
        const updatedPrimary = {
          id: primaryImage?.id ?? `img-${Date.now()}`,
          product_id: id || '',
          image_url: trimmedUrl,
          alt_text_en: primaryImage?.alt_text_en || nameEn,
          alt_text_fr: primaryImage?.alt_text_fr || nameFr,
          display_order: primaryImage?.display_order ?? 0,
          is_primary: true,
        };
        nextImages = primaryImage
          ? existingImages.map((img, index) =>
              index === primaryIndex ? { ...img, ...updatedPrimary } : img
            )
          : [updatedPrimary];
      }

      const payload: Partial<Product> = {
        ...formData,
        id: id || `prod-${Date.now()}`,
        name_en: nameEn,
        name_fr: nameFr,
        slug,
        sku,
        short_desc_en: toShortDescription(descEn),
        short_desc_fr: toShortDescription(descFr),
        desc_en: descEn,
        desc_fr: descFr,
        base_price_cents: priceCents,
        track_inventory: formData.track_inventory ?? false,
        is_in_stock: formData.track_inventory
          ? (formData.stock_quantity ?? 0) > 0
          : (formData.is_in_stock ?? true),
        images: nextImages,
        variants: formData.variants ?? [],
      };

      await productService.saveProduct(payload);
      navigate('/admin/products');
    } catch (err) {
      console.error('Failed to save product', err);
      const fallback = isFrench
        ? 'Impossible d’enregistrer l’article.'
        : 'Unable to save the product.';
      const message = getErrorMessage(err, fallback);

      if (message.includes('products_sku_key')) {
        setSaveError(
          isFrench
            ? 'Ce SKU est déjà utilisé. Choisissez-en un autre dans les options avancées.'
            : 'This SKU is already in use. Choose another one in the advanced options.'
        );
      } else if (message.includes('products_slug_key')) {
        setSaveError(
          isFrench
            ? 'Ce slug est déjà utilisé. Choisissez-en un autre dans les options avancées.'
            : 'This slug is already in use. Choose another one in the advanced options.'
        );
      } else {
        setSaveError(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminLayout
      title={
        isEditing
          ? isFrench
            ? 'Modifier l’article'
            : 'Edit Product'
          : isFrench
            ? 'Ajouter un article'
            : 'Add New Product'
      }
      subtitle={
        isFrench
          ? 'Nom, description, prix, visuel et disponibilité — l’essentiel pour publier un article'
          : 'Name, description, price, visual and availability — everything needed to publish a product'
      }
      actionButton={
        <Link
          to="/admin/products"
          className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isFrench ? 'Retour' : 'Back'}</span>
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
        {saveError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
            {saveError}
          </div>
        )}

        {/* 1. Essential information */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-3">
            {isFrench ? '1. Informations de l’article' : '1. Product Information'}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isFrench ? 'Type de contenu' : 'Content type'}
              </label>
              <select
                value={formData.product_type ?? 'food_product'}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    product_type: e.target.value as Product['product_type'],
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-orange-500 focus:outline-none bg-white"
              >
                <option value="dish">{isFrench ? 'Plat à commander' : 'Dish to order'}</option>
                <option value="food_product">
                  {isFrench ? 'Produit alimentaire' : 'Food product'}
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isFrench ? 'Nom de l’article (EN) *' : 'Product Name (EN) *'}
              </label>
              <input
                type="text"
                required
                value={formData.name_en || ''}
                onChange={(e) => setFormData((prev) => ({ ...prev, name_en: e.target.value }))}
                placeholder={isFrench ? 'ex. Classic Oversized Hoodie' : 'e.g. Classic Oversized Hoodie'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isFrench ? 'Nom de l’article (FR) *' : 'Product Name (FR) *'}
              </label>
              <input
                type="text"
                required
                value={formData.name_fr || ''}
                onChange={(e) => setFormData((prev) => ({ ...prev, name_fr: e.target.value }))}
                placeholder={isFrench ? 'ex. Sweat à Capuche Oversize Classique' : 'e.g. Sweat à Capuche Oversize Classique'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isFrench ? 'Description (EN) — facultative' : 'Description (EN) — optional'}
              </label>
              <textarea
                rows={4}
                value={formData.desc_en || ''}
                onChange={(e) => setFormData((prev) => ({ ...prev, desc_en: e.target.value }))}
                placeholder={
                  isFrench
                    ? 'Matière, coupe, détails… (laissez vide si inutile)'
                    : 'Fabric, fit, details… (leave empty if not needed)'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isFrench ? 'Description (FR) — facultative' : 'Description (FR) — optional'}
              </label>
              <textarea
                rows={4}
                value={formData.desc_fr || ''}
                onChange={(e) => setFormData((prev) => ({ ...prev, desc_fr: e.target.value }))}
                placeholder={
                  isFrench
                    ? 'Matière, coupe, détails… (laissez vide si inutile)'
                    : 'Fabric, fit, details… (leave empty if not needed)'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isFrench ? 'Prix de vente ($ USD) *' : 'Selling Price ($ USD) *'}
            </label>
            <div className="relative max-w-xs">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                $
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={formData.base_price_cents ? formData.base_price_cents / 100 : ''}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    base_price_cents: e.target.value
                      ? Math.round(parseFloat(e.target.value) * 100)
                      : 0,
                  }))
                }
                placeholder="29.00"
                className="w-full pl-7 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-orange-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Availability */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  {isFrench ? 'Disponibilité *' : 'Availability *'}
                </label>
                <p className="text-[11px] text-slate-400">
                  {formData.track_inventory
                    ? isFrench
                      ? 'Calculée automatiquement à partir de la quantité exacte.'
                      : 'Calculated automatically from the exact quantity.'
                    : isFrench
                      ? 'Affichée sans indiquer de quantité exacte.'
                      : 'Shown without an exact quantity.'}
                </p>
              </div>

              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.track_inventory ?? false}
                  onChange={(e) => {
                    const track = e.target.checked;
                    setFormData((prev) => ({
                      ...prev,
                      track_inventory: track,
                      is_in_stock: track
                        ? prev.is_in_stock
                        : (prev.stock_quantity ?? 0) > 0,
                    }));
                  }}
                  className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500"
                />
                <span className="text-xs font-bold text-slate-700">
                  {isFrench ? 'Gérer la quantité exacte' : 'Track exact quantity'}
                </span>
              </label>
            </div>

            {formData.track_inventory ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isFrench ? 'Quantité en stock' : 'Stock quantity'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.stock_quantity ?? 0}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        stock_quantity: parseInt(e.target.value || '0', 10),
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isFrench ? 'Seuil de stock bas' : 'Low stock threshold'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.low_stock_threshold ?? 5}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        low_stock_threshold: parseInt(e.target.value || '0', 10),
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-orange-500 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, is_in_stock: true }))}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                    formData.is_in_stock !== false
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isFrench ? 'En stock' : 'In stock'}
                </button>
                <button
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, is_in_stock: false }))}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                    formData.is_in_stock === false
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isFrench ? 'En rupture' : 'Out of stock'}
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label htmlFor="product-weight" className="block text-xs font-bold text-slate-700">
              {isFrench ? 'Poids d’expédition (par unité, emballage inclus)' : 'Shipping weight (per unit, incl. packaging)'}
            </label>
            <div className="flex gap-2 max-w-xs">
              <input
                id="product-weight"
                type="number"
                min="0"
                step="0.001"
                value={formData.weight ?? ''}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    weight: e.target.value === '' ? null : parseFloat(e.target.value),
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-orange-500 focus:outline-none"
              />
              <select
                aria-label={isFrench ? 'Unité de poids' : 'Weight unit'}
                value={formData.weight_unit ?? 'lb'}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, weight_unit: e.target.value as Product['weight_unit'] }))
                }
                className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold bg-white"
              >
                <option value="lb">lb</option>
                <option value="oz">oz</option>
                <option value="kg">kg</option>
                <option value="g">g</option>
              </select>
            </div>
            {!(formData.weight && formData.weight > 0) && (
              <p className="text-[11px] font-semibold text-amber-700">
                {isFrench
                  ? 'Sans poids, ce produit ne peut pas être commandé (les frais de livraison ne peuvent pas être calculés).'
                  : 'Without a weight, this product cannot be ordered (shipping cannot be quoted).'}
              </p>
            )}
          </div>

          <label className="flex items-start space-x-3 cursor-pointer pt-2 border-t border-slate-100">
            <input
              type="checkbox"
              checked={formData.is_featured ?? false}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, is_featured: e.target.checked }))
              }
              className="mt-0.5 w-4 h-4 rounded text-orange-600 focus:ring-orange-500"
            />
            <span>
              <span className="block text-xs font-bold text-slate-700">
                {isFrench ? 'Afficher dans le slide d’accueil' : 'Show in homepage slide'}
              </span>
              <span className="block text-[11px] text-slate-400">
                {isFrench
                  ? 'Le produit sera ajouté au carrousel avec son image principale (ou un visuel par défaut).'
                  : 'The product will be added to the carousel using its primary image (or a placeholder).'}
              </span>
              {formData.is_published === false && (
                <span className="block text-[11px] text-amber-600 font-bold">
                  {isFrench
                    ? 'Le produit doit être publié pour apparaître dans le slide.'
                    : 'The product must be published to appear in the slide.'}
                </span>
              )}
            </span>
          </label>
        </div>

        {/* 2. Product image */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-3 flex items-center space-x-2">
            <ImageIcon className="w-4 h-4 text-orange-600" />
            <span>{isFrench ? '2. Visuel de l’article' : '2. Product Visual'}</span>
          </h3>

          {imageUrlInput ? (
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <img
                src={imageUrlInput}
                alt={isFrench ? 'Aperçu de l’article' : 'Product preview'}
                className="w-36 h-36 rounded-2xl object-cover border border-slate-200 bg-slate-50"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setIsMediaPickerOpen(true)}
                  className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                >
                  <Library className="w-4 h-4" />
                  <span>{isFrench ? 'Changer l’image' : 'Change image'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setImageUrlInput('')}
                  className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-rose-50 hover:text-rose-600 text-slate-600 text-xs font-bold transition"
                >
                  <X className="w-4 h-4" />
                  <span>{isFrench ? 'Retirer' : 'Remove'}</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsMediaPickerOpen(true)}
              className="w-full flex flex-col items-center justify-center gap-2 py-10 rounded-2xl border-2 border-dashed border-slate-300 hover:border-orange-400 hover:bg-orange-50/40 transition text-slate-500"
            >
              <ImageIcon className="w-8 h-8 text-slate-400" />
              <span className="text-xs font-bold">
                {isFrench
                  ? 'Choisir une image dans la médiathèque'
                  : 'Choose an image from the media library'}
              </span>
              <span className="text-[10px] text-slate-400">
                {isFrench ? 'JPG, PNG ou WebP' : 'JPG, PNG or WebP'}
              </span>
            </button>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isFrench ? 'URL de l’image (optionnel)' : 'Image URL (optional)'}
            </label>
            <input
              type="url"
              value={imageUrlInput}
              onChange={(e) => setImageUrlInput(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:ring-2 focus:ring-orange-500 focus:outline-none"
            />
          </div>
        </div>

        {/* 3. Advanced options (collapsed by default) */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => setAdvancedOpen((open) => !open)}
            className="w-full flex items-center justify-between p-5 sm:px-8 text-left hover:bg-slate-50 transition"
          >
            <div>
              <span className="block text-sm font-black uppercase tracking-wider text-slate-900">
                {isFrench ? 'Options avancées' : 'Advanced options'}
              </span>
              <span className="block text-[11px] text-slate-400 font-medium">
                {isFrench
                  ? 'Stock, catégorie, variantes, SKU et slug'
                  : 'Stock, category, variants, SKU and slug'}
              </span>
            </div>
            {advancedOpen ? (
              <ChevronUp className="w-5 h-5 text-slate-400" />
            ) : (
              <ChevronDown className="w-5 h-5 text-slate-400" />
            )}
          </button>

          {advancedOpen && (
            <div className="p-6 sm:p-8 space-y-6 border-t border-slate-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isFrench ? 'Catégorie' : 'Category'}
                  </label>
                  <select
                    value={formData.category_id || ''}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, category_id: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-orange-500 focus:outline-none bg-white"
                  >
                    <option value="">{isFrench ? 'Aucune catégorie' : 'None / General'}</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {isFrench ? category.name_fr : category.name_en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isFrench ? 'Prix barré ($ USD, optionnel)' : 'Compare-at Price ($ USD, optional)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={
                      formData.compare_at_price_cents
                        ? formData.compare_at_price_cents / 100
                        : ''
                    }
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        compare_at_price_cents: e.target.value
                          ? Math.round(parseFloat(e.target.value) * 100)
                          : undefined,
                      }))
                    }
                    placeholder="39.00"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    SKU
                  </label>
                  <input
                    type="text"
                    value={formData.sku || ''}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, sku: e.target.value }))
                    }
                    placeholder={isFrench ? 'Auto-généré si vide' : 'Auto-generated if empty'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:ring-2 focus:ring-orange-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isFrench ? 'Slug URL' : 'URL Slug'}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={formData.slug || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, slug: e.target.value }))
                      }
                      placeholder={slugify(formData.name_en || '') || 'auto-genere'}
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:ring-2 focus:ring-orange-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          slug: slugify(prev.name_en || ''),
                        }))
                      }
                      className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition"
                    >
                      {isFrench ? 'Générer' : 'Generate'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-2">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_published ?? true}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, is_published: e.target.checked }))
                    }
                    className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500"
                  />
                  <span className="text-xs font-bold text-slate-700">
                    {isFrench ? 'Publier immédiatement' : 'Publish immediately'}
                  </span>
                </label>
              </div>

              {/* Variants */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase tracking-wider text-slate-700">
                    {isFrench ? 'Variantes (tailles / couleurs)' : 'Variants (sizes / colors)'}
                  </label>
                  <button
                    type="button"
                    onClick={handleAddVariant}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-orange-50 text-orange-700 hover:bg-orange-100 text-xs font-bold transition border border-orange-200"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isFrench ? 'Ajouter' : 'Add'}</span>
                  </button>
                </div>

                {formData.variants && formData.variants.length > 0 ? (
                  <div className="space-y-2">
                    {formData.variants.map((variant, index) => (
                      <div
                        key={variant.id}
                        className="grid grid-cols-1 sm:grid-cols-[110px_1fr_1fr_80px_80px_36px] gap-2 items-center p-3 rounded-xl bg-slate-50 border border-slate-200"
                      >
                        <input
                          type="text"
                          value={variant.option_type}
                          onChange={(e) => updateVariant(index, { option_type: e.target.value })}
                          placeholder="Size"
                          className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-bold bg-white"
                        />
                        <input
                          type="text"
                          value={variant.option_value_en}
                          onChange={(e) =>
                            updateVariant(index, { option_value_en: e.target.value })
                          }
                          placeholder="Value EN (e.g. Large)"
                          className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                        />
                        <input
                          type="text"
                          value={variant.option_value_fr}
                          onChange={(e) =>
                            updateVariant(index, { option_value_fr: e.target.value })
                          }
                          placeholder="Value FR (ex. Grand)"
                          className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                        />
                        {formData.track_inventory ? (
                          <input
                            type="number"
                            min="0"
                            value={variant.stock_quantity}
                            onChange={(e) =>
                              updateVariant(index, {
                                stock_quantity: parseInt(e.target.value || '0', 10),
                              })
                            }
                            placeholder="Stock"
                            className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-bold bg-white"
                          />
                        ) : (
                          <span className="px-2 py-1.5 text-center text-[10px] text-slate-400 italic">
                            {isFrench ? 'Statut global' : 'Global status'}
                          </span>
                        )}
                        <input
                          type="number"
                          min="0"
                          step="0.001"
                          value={variant.weight ?? ''}
                          onChange={(e) =>
                            updateVariant(index, {
                              weight: e.target.value === '' ? null : parseFloat(e.target.value),
                            })
                          }
                          placeholder={`${isFrench ? 'Poids' : 'Weight'} (${formData.weight_unit ?? 'lb'})`}
                          title={isFrench ? 'Poids propre à la variante (vide = poids du produit)' : 'Variant weight (empty = product weight)'}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveVariant(variant.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg justify-self-start sm:justify-self-center"
                          title={isFrench ? 'Supprimer la variante' : 'Delete variant'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">
                    {isFrench
                      ? 'Aucune variante. L’article utilisera le prix et la disponibilité globaux.'
                      : 'No variants. The product will use the global price and availability.'}
                  </p>
                )}

                {!formData.track_inventory &&
                  formData.variants &&
                  formData.variants.length > 0 && (
                    <p className="text-[11px] text-slate-400">
                      {isFrench
                        ? 'Le stock des variantes est ignoré : la disponibilité « En stock / En rupture » s’applique à tout l’article.'
                        : 'Variant stock is ignored: the In stock / Out of stock availability applies to the whole product.'}
                    </p>
                  )}
              </div>
            </div>
          )}
        </div>

        {/* Submit */}
        <div className="flex items-center justify-end space-x-3 pt-2">
          <Link
            to="/admin/products"
            className="px-6 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition"
          >
            {isFrench ? 'Annuler' : 'Cancel'}
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center space-x-2 px-6 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-sm disabled:opacity-60 transition"
          >
            <Save className="w-4 h-4" />
            <span>
              {submitting
                ? isFrench
                  ? 'Enregistrement...'
                  : 'Saving...'
                : isFrench
                  ? 'Enregistrer l’article'
                  : 'Save Product'}
            </span>
          </button>
        </div>
      </form>

      <MediaPickerModal
        isOpen={isMediaPickerOpen}
        onClose={() => setIsMediaPickerOpen(false)}
        onSelect={setImageUrlInput}
        selectedUrl={imageUrlInput}
        isFrench={isFrench}
      />
    </AdminLayout>
  );
};
