import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2, Edit2, Check, FolderTree } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { useCategories } from '../../hooks/useCategories';
import { categoryService } from '../../services/categoryService';
import { Category } from '../../types/product';
import { getErrorMessage } from '../../utils/errors';

export const AdminCategoriesPage: React.FC = () => {
  const { i18n } = useTranslation();
  const { categories, loading, refetch } = useCategories(false);

  const isFrench = i18n.language.startsWith('fr');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null);

  const [nameEn, setNameEn] = useState('');
  const [nameFr, setNameFr] = useState('');
  const [slug, setSlug] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const openCreateModal = () => {
    setEditingCategory(null);
    setNameEn('');
    setNameFr('');
    setSlug('');
    setImageUrl('');
    setIsModalOpen(true);
  };

  const openEditModal = (cat: Category) => {
    setEditingCategory(cat);
    setNameEn(cat.name_en);
    setNameFr(cat.name_fr);
    setSlug(cat.slug);
    setImageUrl(cat.image_url || '');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    try {
      await categoryService.saveCategory({
        id: editingCategory?.id,
        name_en: nameEn,
        name_fr: nameFr,
        slug: slug || nameEn.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        image_url: imageUrl,
        is_active: editingCategory ? editingCategory.is_active : true,
      });
      setIsModalOpen(false);
      refetch();
    } catch (err) {
      setSaveError(
        getErrorMessage(
          err,
          isFrench ? 'Impossible d’enregistrer la catégorie.' : 'Unable to save the category.'
        )
      );
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(isFrench ? `Supprimer la catégorie "${name}" ?` : `Delete category "${name}"?`)) {
      setActionError(null);
      try {
        await categoryService.deleteCategory(id);
        refetch();
      } catch (err) {
        setActionError(
          getErrorMessage(
            err,
            isFrench ? 'Impossible de supprimer la catégorie.' : 'Unable to delete the category.'
          )
        );
      }
    }
  };

  return (
    <AdminLayout
      title={isFrench ? 'Gestion des Catégories' : 'Categories Management'}
      subtitle={isFrench ? 'Créez et organisez vos rayons bilingues' : 'Organize and structure bilingual catalog categories'}
      actionButton={
        <button
          onClick={openCreateModal}
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          <span>{isFrench ? 'Nouvelle Catégorie' : 'Add Category'}</span>
        </button>
      }
    >
      <div className="space-y-6">

        {actionError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
            {actionError}
          </div>
        )}
        
        {/* Table of Categories */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">{isFrench ? 'Catégorie' : 'Category'}</th>
                <th className="py-3.5 px-4">Slug</th>
                <th className="py-3.5 px-4">{isFrench ? 'Nom (Français)' : 'Name (French)'}</th>
                <th className="py-3.5 px-4">{isFrench ? 'Statut' : 'Status'}</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    {isFrench ? 'Chargement...' : 'Loading categories...'}
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    {isFrench ? 'Aucune catégorie configurée' : 'No categories configured'}
                  </td>
                </tr>
              ) : (
                categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-4 flex items-center space-x-3">
                      {cat.image_url ? (
                        <img
                          src={cat.image_url}
                          alt={cat.name_en}
                          className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                          <FolderTree className="w-5 h-5" />
                        </div>
                      )}
                      <div>
                        <span className="font-bold text-slate-900 block">{cat.name_en}</span>
                        <span className="text-[10px] text-slate-400">
                          {cat.item_count !== undefined ? `${cat.item_count} items` : ''}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-4 font-mono text-slate-500 font-semibold">
                      {cat.slug}
                    </td>

                    <td className="py-3 px-4 text-slate-800 font-semibold">
                      {cat.name_fr}
                    </td>

                    <td className="py-3 px-4">
                      <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        <Check className="w-3 h-3" />
                        <span>Active</span>
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          onClick={() => openEditModal(cat)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-orange-600 hover:bg-slate-100 transition"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(cat.id, cat.name_en)}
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

      {/* Modal create / edit category */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-4">
            <h3 className="text-base font-black text-slate-900">
              {editingCategory
                ? isFrench ? 'Modifier la catégorie' : 'Edit Category'
                : isFrench ? 'Nouvelle Catégorie' : 'Create Category'}
            </h3>

            <form onSubmit={handleSave} className="space-y-4 text-xs font-bold text-slate-700">
              {saveError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold">
                  {saveError}
                </div>
              )}

              <div>
                <label className="block mb-1">Name in English *</label>
                <input
                  type="text"
                  required
                  value={nameEn}
                  onChange={(e) => {
                    setNameEn(e.target.value);
                    if (!editingCategory) {
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium"
                />
              </div>

              <div>
                <label className="block mb-1">Nom en Français *</label>
                <input
                  type="text"
                  required
                  value={nameFr}
                  onChange={(e) => setNameFr(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium"
                />
              </div>

              <div>
                <label className="block mb-1">URL Slug *</label>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-medium"
                />
              </div>

              <div>
                <label className="block mb-1">Image URL (optional)</label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-medium"
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  {isFrench ? 'Annuler' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white"
                >
                  {isFrench ? 'Enregistrer' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
