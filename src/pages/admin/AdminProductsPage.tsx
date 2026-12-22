import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { 
  Plus, 
  Search, 
  Eye, 
  EyeOff, 
  Trash2, 
  Edit3, 
  Copy,
  CheckCircle2, 
  AlertTriangle 
} from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { useProducts } from '../../hooks/useProducts';
import { productService } from '../../services/productService';
import { formatCurrency } from '../../utils/currency';
import { getErrorMessage } from '../../utils/errors';
import {
  getAvailableStock,
  isProductLowStock,
  isProductOutOfStock,
} from '../../utils/stock';

export const AdminProductsPage: React.FC = () => {
  const { i18n } = useTranslation();
  const { products, loading, refetch, togglePublish, removeProduct } = useProducts(false); // fetch all (including drafts)
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [actionError, setActionError] = useState<string | null>(null);

  const isFrench = i18n.language.startsWith('fr');

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name_en.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.name_fr.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchTerm.toLowerCase());

    if (statusFilter === 'published') return matchesSearch && p.is_published;
    if (statusFilter === 'draft') return matchesSearch && !p.is_published;
    return matchesSearch;
  });

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(isFrench ? `Supprimer définitivement "${name}" ?` : `Permanently delete "${name}"?`)) {
      setActionError(null);
      try {
        await removeProduct(id);
      } catch (err) {
        setActionError(
          getErrorMessage(
            err,
            isFrench ? 'Impossible de supprimer l’article.' : 'Unable to delete the product.'
          )
        );
      }
    }
  };

  const handleTogglePublish = async (id: string, isPublished: boolean) => {
    setActionError(null);
    try {
      await togglePublish(id, isPublished);
    } catch (err) {
      setActionError(
        getErrorMessage(
          err,
          isFrench ? 'Impossible de changer la visibilité.' : 'Unable to change the visibility.'
        )
      );
    }
  };

  const handleDuplicate = async (product: typeof products[0]) => {
    setActionError(null);
    const stamp = Date.now();
    const unique = `${stamp.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    const cloned = {
      ...product,
      id: `prod-${stamp}`,
      slug: `${product.slug}-copy-${unique}`,
      sku: `${product.sku}-CP-${unique}`,
      name_en: `${product.name_en} (Copy)`,
      name_fr: `${product.name_fr} (Copie)`,
      is_published: false, // cloned as draft by default
      images: (product.images ?? []).map((image, index) => ({
        ...image,
        id: `img-copy-${stamp}-${index}`,
        product_id: '',
      })),
      variants: (product.variants ?? []).map((variant, index) => ({
        ...variant,
        id: `var-copy-${stamp}-${index}`,
        product_id: '',
        sku: `${product.sku}-CP-${unique}-${index + 1}`,
      })),
    };
    try {
      await productService.saveProduct(cloned);
      refetch();
    } catch (err) {
      setActionError(
        getErrorMessage(
          err,
          isFrench ? 'Impossible de dupliquer l’article.' : 'Unable to duplicate the product.'
        )
      );
    }
  };

  return (
    <AdminLayout
      title={isFrench ? 'Gestion des Articles & Produits' : 'Products & Catalog CMS'}
      subtitle={isFrench ? 'Contrôlez les produits, prix, stocks et publications en direct' : 'Manage articles, prices, stock levels and live visibility'}
      actionButton={
        <Link
          to="/admin/products/new"
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          <span>{isFrench ? 'Ajouter un article' : 'Add Product'}</span>
        </Link>
      }
    >
      <div className="space-y-6">

        {actionError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
            {actionError}
          </div>
        )}
        
        {/* Filter & Search Bar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={isFrench ? 'Rechercher par nom, SKU...' : 'Search by name, SKU...'}
              className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-slate-50"
            />
          </div>

          <div className="flex items-center space-x-2 w-full sm:w-auto">
            <span className="text-xs font-semibold text-slate-500">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 focus:outline-none"
            >
              <option value="all">{isFrench ? 'Tous les produits' : 'All Products'}</option>
              <option value="published">{isFrench ? 'Publiés en boutique' : 'Published'}</option>
              <option value="draft">{isFrench ? 'Brouillons / Masqués' : 'Drafts / Hidden'}</option>
            </select>
          </div>
        </div>

        {/* Products Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">{isFrench ? 'Produit' : 'Product'}</th>
                  <th className="py-3.5 px-4">{isFrench ? 'Type' : 'Type'}</th>
                  <th className="py-3.5 px-4">SKU</th>
                  <th className="py-3.5 px-4">{isFrench ? 'Prix (USD)' : 'Price (USD)'}</th>
                  <th className="py-3.5 px-4">{isFrench ? 'Stock' : 'Inventory'}</th>
                  <th className="py-3.5 px-4">{isFrench ? 'Visibilité' : 'Status'}</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      {isFrench ? 'Chargement des produits...' : 'Loading products...'}
                    </td>
                  </tr>
                ) : filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      {isFrench ? 'Aucun produit correspondant' : 'No products found'}
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
                    const isLowStock = isProductLowStock(p);
                    const isOutOfStock = isProductOutOfStock(p);
                    const img = p.images?.[0]?.image_url || '/placeholder.svg';

                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70 transition">
                        
                        {/* Image & Title */}
                        <td className="py-3 px-4 flex items-center space-x-3">
                          <img
                            src={img}
                            alt={p.name_en}
                            className="w-12 h-12 rounded-xl object-cover bg-slate-100 shrink-0 border border-slate-200"
                          />
                          <div>
                            <span className="font-bold text-slate-900 block line-clamp-1">
                              {isFrench ? p.name_fr : p.name_en}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {p.variants?.length || 0} {isFrench ? 'variante(s)' : 'variant(s)'}
                            </span>
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <span className="inline-flex px-2 py-1 rounded-full bg-orange-50 text-orange-700 text-[10px] font-bold whitespace-nowrap">
                            {p.product_type === 'dish'
                              ? isFrench ? 'Plat' : 'Dish'
                              : isFrench ? 'Alimentaire' : 'Food product'}
                          </span>
                        </td>

                        {/* SKU */}
                        <td className="py-3 px-4 font-mono text-slate-600 font-semibold">
                          {p.sku}
                        </td>

                        {/* Price */}
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {formatCurrency(p.base_price_cents)}
                        </td>

                        {/* Stock */}
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-1.5">
                            {isOutOfStock ? (
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                                <AlertTriangle className="w-3 h-3" />
                                <span>{isFrench ? 'Rupture' : 'Out'}</span>
                              </span>
                            ) : isLowStock ? (
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                <AlertTriangle className="w-3 h-3" />
                                <span>
                                  {getAvailableStock(p)} ({isFrench ? 'Faible' : 'Low'})
                                </span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>
                                  {p.track_inventory
                                    ? `${getAvailableStock(p)} ${isFrench ? 'en stock' : 'in stock'}`
                                    : isFrench
                                      ? 'En stock'
                                      : 'In stock'}
                                </span>
                              </span>
                            )}
                          </div>
                          {!(p.weight && Number(p.weight) > 0) && (
                            <span className="mt-1 inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold" title={isFrench ? 'Les frais de livraison ne peuvent pas être calculés' : 'Shipping cannot be quoted'}>
                              <AlertTriangle className="w-3 h-3" />
                              <span>{isFrench ? 'Poids manquant' : 'No weight'}</span>
                            </span>
                          )}
                        </td>

                        {/* Status Toggle */}
                        <td className="py-3 px-4">
                          <button
                            onClick={() => handleTogglePublish(p.id, !p.is_published)}
                            className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition ${
                              p.is_published
                                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                            }`}
                          >
                            {p.is_published ? (
                              <>
                                <Eye className="w-3 h-3" />
                                <span>{isFrench ? 'Publié' : 'Published'}</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3 h-3" />
                                <span>{isFrench ? 'Masqué' : 'Draft'}</span>
                              </>
                            )}
                          </button>
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              onClick={() => handleDuplicate(p)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 transition"
                              title={isFrench ? 'Dupliquer' : 'Duplicate'}
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <Link
                              to={`/admin/products/${p.id}/edit`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-orange-600 hover:bg-slate-100 transition"
                              title={isFrench ? 'Modifier' : 'Edit'}
                            >
                              <Edit3 className="w-4 h-4" />
                            </Link>
                            <button
                              onClick={() => handleDelete(p.id, p.name_en)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 transition"
                              title={isFrench ? 'Supprimer' : 'Delete'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>

                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </AdminLayout>
  );
};
