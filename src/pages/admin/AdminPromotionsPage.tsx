import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Tag, Trash2, Edit2, Eye, EyeOff } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { promotionService, Promotion } from '../../services/promotionService';
import { formatCurrency } from '../../utils/currency';
import { getErrorMessage } from '../../utils/errors';

export const AdminPromotionsPage: React.FC = () => {
  const { i18n } = useTranslation();
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<Partial<Promotion>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const isFrench = i18n.language.startsWith('fr');

  const loadPromotions = async () => {
    setLoading(true);
    setActionError(null);
    try {
      const data = await promotionService.getAllPromotions();
      setPromotions(data);
    } catch (err) {
      setActionError(
        getErrorMessage(
          err,
          isFrench ? 'Impossible de charger les promotions.' : 'Unable to load promotions.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPromotions();
  }, []);

  const openAddModal = () => {
    setEditingPromo({
      id: `promo-${Date.now()}`,
      code: '',
      discount_type: 'percentage',
      discount_value: 10,
      min_order_cents: 0,
      is_active: true,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (p: Promotion) => {
    setEditingPromo(p);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPromo.code) return;

    setSaveError(null);
    try {
      await promotionService.savePromotion(editingPromo);
      setIsModalOpen(false);
      loadPromotions();
    } catch (err) {
      setSaveError(
        getErrorMessage(
          err,
          isFrench ? 'Impossible d’enregistrer le code promo.' : 'Unable to save the promo code.'
        )
      );
    }
  };

  const handleDelete = async (id: string, code: string) => {
    if (window.confirm(isFrench ? `Supprimer le code "${code}" ?` : `Delete promo code "${code}"?`)) {
      setActionError(null);
      try {
        await promotionService.deletePromotion(id);
        loadPromotions();
      } catch (err) {
        setActionError(
          getErrorMessage(
            err,
            isFrench ? 'Impossible de supprimer le code promo.' : 'Unable to delete the promo code.'
          )
        );
      }
    }
  };

  const handleToggle = async (id: string, isActive: boolean) => {
    setActionError(null);
    try {
      await promotionService.toggleActive(id, isActive);
      setPromotions((prev) => prev.map((p) => (p.id === id ? { ...p, is_active: isActive } : p)));
    } catch (err) {
      setActionError(
        getErrorMessage(
          err,
          isFrench ? 'Impossible de changer le statut du code promo.' : 'Unable to change the promo code status.'
        )
      );
    }
  };

  return (
    <AdminLayout
      title={isFrench ? 'Codes Promotionnels & Réductions' : 'Promotions & Coupons CMS'}
      subtitle={isFrench ? 'Créez et configurez des codes de remise en pourcentage ou montant fixe' : 'Configure percentage or dollar amount discounts for customers'}
      actionButton={
        <button
          onClick={openAddModal}
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          <span>{isFrench ? 'Nouveau Code Promo' : 'Create Promo Code'}</span>
        </button>
      }
    >
      <div className="space-y-6">

        {actionError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
            {actionError}
          </div>
        )}
        
        {/* Promotions Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-6">Code</th>
                <th className="py-3.5 px-6">Type & Value</th>
                <th className="py-3.5 px-6">Min. Order</th>
                <th className="py-3.5 px-6">Usages</th>
                <th className="py-3.5 px-6">Status</th>
                <th className="py-3.5 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Loading promotions...
                  </td>
                </tr>
              ) : promotions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    {isFrench ? 'Aucun code promo créé' : 'No promotional codes created yet'}
                  </td>
                </tr>
              ) : (
                promotions.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition">
                    
                    {/* Code badge */}
                    <td className="py-3.5 px-6 flex items-center space-x-2">
                      <Tag className="w-3.5 h-3.5 text-orange-600" />
                      <span className="font-mono font-black text-slate-900 bg-orange-50 text-orange-700 px-2.5 py-1 rounded-lg border border-orange-200">
                        {p.code}
                      </span>
                    </td>

                    {/* Value */}
                    <td className="py-3.5 px-6 font-bold text-slate-900">
                      {p.discount_type === 'percentage'
                        ? `${p.discount_value}% OFF`
                        : `${formatCurrency(p.discount_value)} OFF`}
                    </td>

                    {/* Minimum order */}
                    <td className="py-3.5 px-6 text-slate-600">
                      {p.min_order_cents > 0 ? formatCurrency(p.min_order_cents) : 'None'}
                    </td>

                    {/* Usages */}
                    <td className="py-3.5 px-6 font-bold text-slate-800">
                      {p.usage_count} orders
                    </td>

                    {/* Status toggle */}
                    <td className="py-3.5 px-6">
                      <button
                        onClick={() => handleToggle(p.id, !p.is_active)}
                        className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition ${
                          p.is_active
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {p.is_active ? (
                          <>
                            <Eye className="w-3 h-3" />
                            <span>Active</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3 h-3" />
                            <span>Disabled</span>
                          </>
                        )}
                      </button>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-6 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          onClick={() => openEditModal(p)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-orange-600 hover:bg-slate-100 transition"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(p.id, p.code)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

      </div>

      {/* Modal Add / Edit Promo */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-4">
            <h3 className="text-base font-black text-slate-900">
              {editingPromo.code ? 'Edit Promo Code' : 'Create Promo Code'}
            </h3>

            <form onSubmit={handleSave} className="space-y-4 text-xs font-bold text-slate-700">
              {saveError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold">
                  {saveError}
                </div>
              )}

              <div>
                <label className="block mb-1">Coupon Code (e.g. SUMMER20) *</label>
                <input
                  type="text"
                  required
                  value={editingPromo.code || ''}
                  onChange={(e) => setEditingPromo((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-black uppercase"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1">Discount Type</label>
                  <select
                    value={editingPromo.discount_type || 'percentage'}
                    onChange={(e) => setEditingPromo((p) => ({ ...p, discount_type: e.target.value as 'percentage' | 'fixed_amount' }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed_amount">Fixed Amount ($)</option>
                  </select>
                </div>

                <div>
                  <label className="block mb-1">
                    {editingPromo.discount_type === 'percentage' ? 'Percentage (e.g. 15%)' : 'Amount ($ USD)'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={
                      editingPromo.discount_type === 'fixed_amount'
                        ? (editingPromo.discount_value || 0) / 100
                        : editingPromo.discount_value || 10
                    }
                    onChange={(e) => {
                      const val = parseFloat(e.target.value || '0');
                      setEditingPromo((p) => ({
                        ...p,
                        discount_value: p.discount_type === 'fixed_amount' ? Math.round(val * 100) : val,
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block mb-1">Minimum Order ($ USD, 0 for none)</label>
                <input
                  type="number"
                  min="0"
                  value={(editingPromo.min_order_cents || 0) / 100}
                  onChange={(e) => setEditingPromo((p) => ({ ...p, min_order_cents: Math.round(parseFloat(e.target.value || '0') * 100) }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                />
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <input
                  type="checkbox"
                  id="promo_active_check"
                  checked={editingPromo.is_active ?? true}
                  onChange={(e) => setEditingPromo((p) => ({ ...p, is_active: e.target.checked }))}
                  className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500"
                />
                <label htmlFor="promo_active_check" className="cursor-pointer">
                  Activate this promo code immediately
                </label>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold"
                >
                  Save Code
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
