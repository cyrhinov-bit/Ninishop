import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  Plus, 
  Trash2, 
  Edit2, 
  Eye, 
  EyeOff, 
  Calendar, 
  ExternalLink,
  Smartphone,
  Monitor
} from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { useHeroSlides } from '../../hooks/useHeroSlides';
import { bannerService } from '../../services/bannerService';
import { HeroSlide } from '../../types/product';
import { getErrorMessage } from '../../utils/errors';

export const AdminSlidesPage: React.FC = () => {
  const { i18n } = useTranslation();
  const { slides, loading, refetch, toggleActive, removeSlide } = useHeroSlides(false);

  const isFrench = i18n.language.startsWith('fr');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSlide, setEditingSlide] = useState<Partial<HeroSlide>>({});
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [actionError, setActionError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const openAddModal = () => {
    setEditingSlide({
      id: `slide-${Date.now()}`,
      title_en: '',
      title_fr: '',
      subtitle_en: '',
      subtitle_fr: '',
      image_url: '',
      mobile_image_url: '',
      button_text_en: 'Shop Now',
      button_text_fr: 'Acheter maintenant',
      button_url: '#catalog-section',
      link_type: 'internal',
      display_order: slides.length + 1,
      is_active: true,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (slide: HeroSlide) => {
    setEditingSlide(slide);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    try {
      await bannerService.saveSlide(editingSlide);
      setIsModalOpen(false);
      refetch();
    } catch (err) {
      setSaveError(
        getErrorMessage(
          err,
          isFrench ? 'Impossible d’enregistrer la bannière.' : 'Unable to save the banner slide.'
        )
      );
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm(isFrench ? 'Supprimer cette bannière ?' : 'Delete this banner slide?')) {
      setActionError(null);
      try {
        await removeSlide(id);
      } catch (err) {
        setActionError(
          getErrorMessage(
            err,
            isFrench ? 'Impossible de supprimer la bannière.' : 'Unable to delete the banner slide.'
          )
        );
      }
    }
  };

  const handleToggleActive = async (id: string, isActive: boolean) => {
    setActionError(null);
    try {
      await toggleActive(id, isActive);
    } catch (err) {
      setActionError(
        getErrorMessage(
          err,
          isFrench ? 'Impossible de changer le statut de la bannière.' : 'Unable to change the banner status.'
        )
      );
    }
  };

  return (
    <AdminLayout
      title={isFrench ? 'Images Vedettes & Bannières' : 'Hero Banners & Slides'}
      subtitle={isFrench ? 'Gérez le carrousel principal affiché en tête de boutique' : 'Control the featured hero carousel showcased at the top of your shop'}
      actionButton={
        <button
          onClick={openAddModal}
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          <span>{isFrench ? 'Nouvelle Bannière' : 'Add Banner Slide'}</span>
        </button>
      }
    >
      <div className="space-y-6">

        {actionError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
            {actionError}
          </div>
        )}

        <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 text-orange-900 text-xs font-medium leading-relaxed">
          {isFrench
            ? 'Les produits marqués « Afficher dans le slide d’accueil » sont ajoutés automatiquement au carrousel, après les bannières ci-dessous. Modifiez le produit pour changer son slide.'
            : 'Products marked “Show in homepage slide” are automatically added to the carousel after the banners below. Edit the product to change its slide.'}
        </div>
        
        {/* Slides Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Ordre</th>
                <th className="py-3.5 px-4">{isFrench ? 'Aperçu & Titre' : 'Preview & Title'}</th>
                <th className="py-3.5 px-4">{isFrench ? 'Bouton & Lien' : 'CTA Button'}</th>
                <th className="py-3.5 px-4">{isFrench ? 'Période' : 'Schedule'}</th>
                <th className="py-3.5 px-4">{isFrench ? 'Statut' : 'Status'}</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    {isFrench ? 'Chargement des bannières...' : 'Loading slides...'}
                  </td>
                </tr>
              ) : slides.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    {isFrench ? 'Aucune bannière active' : 'No hero slides created yet'}
                  </td>
                </tr>
              ) : (
                slides.map((slide) => (
                  <tr key={slide.id} className="hover:bg-slate-50/70 transition">
                    
                    {/* Display Order */}
                    <td className="py-3 px-4 font-bold text-slate-900 w-12 text-center">
                      #{slide.display_order}
                    </td>

                    {/* Image Preview & Bilingual Title */}
                    <td className="py-3 px-4 flex items-center space-x-3">
                      <img
                        src={slide.image_url}
                        alt="Slide"
                        className="w-16 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                      <div>
                        <span className="font-bold text-slate-900 block line-clamp-1">
                          {isFrench ? (slide.title_fr || slide.title_en) : slide.title_en}
                        </span>
                        <span className="text-[10px] text-slate-400 line-clamp-1">
                          {isFrench ? (slide.subtitle_fr || slide.subtitle_en) : slide.subtitle_en}
                        </span>
                      </div>
                    </td>

                    {/* Button text & URL */}
                    <td className="py-3 px-4">
                      {slide.button_text_en ? (
                        <div className="flex items-center space-x-1.5 text-slate-800 font-semibold">
                          <span className="bg-slate-100 px-2 py-0.5 rounded text-[10px]">
                            {isFrench ? (slide.button_text_fr || slide.button_text_en) : slide.button_text_en}
                          </span>
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">None</span>
                      )}
                    </td>

                    {/* Schedule */}
                    <td className="py-3 px-4 text-[11px] text-slate-500">
                      {slide.start_at || slide.end_at ? (
                        <div className="flex items-center space-x-1">
                          <Calendar className="w-3.5 h-3.5 text-orange-600" />
                          <span>
                            {slide.start_at ? new Date(slide.start_at).toLocaleDateString() : 'Now'} -{' '}
                            {slide.end_at ? new Date(slide.end_at).toLocaleDateString() : 'Always'}
                          </span>
                        </div>
                      ) : (
                        <span>{isFrench ? 'Permanent' : 'Always Active'}</span>
                      )}
                    </td>

                    {/* Active toggle */}
                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleToggleActive(slide.id, !slide.is_active)}
                        className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition ${
                          slide.is_active
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {slide.is_active ? (
                          <>
                            <Eye className="w-3 h-3" />
                            <span>Active</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3 h-3" />
                            <span>Inactive</span>
                          </>
                        )}
                      </button>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          onClick={() => openEditModal(slide)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-orange-600 hover:bg-slate-100 transition"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(slide.id)}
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

      {/* Slide Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl space-y-6 my-8 max-h-[90vh] overflow-y-auto">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">
                {editingSlide.id
                  ? isFrench ? 'Modifier la Bannière Vedette' : 'Edit Hero Banner'
                  : isFrench ? 'Ajouter une Bannière Vedette' : 'Add Hero Banner'}
              </h3>

              {/* Preview device toggle */}
              <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`p-1 rounded ${previewDevice === 'desktop' ? 'bg-white shadow-xs text-orange-600' : 'text-slate-500'}`}
                >
                  <Monitor className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`p-1 rounded ${previewDevice === 'mobile' ? 'bg-white shadow-xs text-orange-600' : 'text-slate-500'}`}
                >
                  <Smartphone className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Live Visual Preview */}
            <div className="relative rounded-xl overflow-hidden bg-slate-900 text-white p-6 shadow-inner" style={{ height: previewDevice === 'mobile' ? '180px' : '200px' }}>
              <img
                src={previewDevice === 'mobile' && editingSlide.mobile_image_url ? editingSlide.mobile_image_url : (editingSlide.image_url || '/placeholder.svg')}
                alt="Preview"
                className="absolute inset-0 w-full h-full object-cover opacity-60"
              />
              <div className="relative z-10 flex flex-col justify-center h-full max-w-md space-y-2">
                <h4 className="text-lg font-black text-white leading-tight">
                  {editingSlide.title_en || 'Your Headline Here'}
                </h4>
                <p className="text-xs text-slate-200 line-clamp-2">
                  {editingSlide.subtitle_en || 'Your promotional campaign subtitle'}
                </p>
                {editingSlide.button_text_en && (
                  <div>
                    <span className="inline-block px-3 py-1.5 rounded-lg bg-orange-600 text-white font-bold text-xs">
                      {editingSlide.button_text_en}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs font-bold text-slate-700">
              {saveError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold">
                  {saveError}
                </div>
              )}
              
              {/* Bilingual Titles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1">Title (English) *</label>
                  <input
                    type="text"
                    required
                    value={editingSlide.title_en || ''}
                    onChange={(e) => setEditingSlide((s) => ({ ...s, title_en: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium"
                  />
                </div>
                <div>
                  <label className="block mb-1">Titre (Français)</label>
                  <input
                    type="text"
                    value={editingSlide.title_fr || ''}
                    onChange={(e) => setEditingSlide((s) => ({ ...s, title_fr: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium"
                  />
                </div>
              </div>

              {/* Bilingual Subtitles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1">Subtitle (English)</label>
                  <input
                    type="text"
                    value={editingSlide.subtitle_en || ''}
                    onChange={(e) => setEditingSlide((s) => ({ ...s, subtitle_en: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium"
                  />
                </div>
                <div>
                  <label className="block mb-1">Sous-titre (Français)</label>
                  <input
                    type="text"
                    value={editingSlide.subtitle_fr || ''}
                    onChange={(e) => setEditingSlide((s) => ({ ...s, subtitle_fr: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium"
                  />
                </div>
              </div>

              {/* Image URLs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1">Desktop Image URL *</label>
                  <input
                    type="url"
                    required
                    value={editingSlide.image_url || ''}
                    onChange={(e) => setEditingSlide((s) => ({ ...s, image_url: e.target.value }))}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-medium"
                  />
                </div>
                <div>
                  <label className="block mb-1">Mobile Image URL (Optional)</label>
                  <input
                    type="url"
                    value={editingSlide.mobile_image_url || ''}
                    onChange={(e) => setEditingSlide((s) => ({ ...s, mobile_image_url: e.target.value }))}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-medium"
                  />
                </div>
              </div>

              {/* Buttons and Links */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block mb-1">Button Text (EN)</label>
                  <input
                    type="text"
                    value={editingSlide.button_text_en || ''}
                    onChange={(e) => setEditingSlide((s) => ({ ...s, button_text_en: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium"
                  />
                </div>
                <div>
                  <label className="block mb-1">Button Text (FR)</label>
                  <input
                    type="text"
                    value={editingSlide.button_text_fr || ''}
                    onChange={(e) => setEditingSlide((s) => ({ ...s, button_text_fr: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium"
                  />
                </div>
                <div>
                  <label className="block mb-1">Button URL / Link</label>
                  <input
                    type="text"
                    value={editingSlide.button_url || ''}
                    onChange={(e) => setEditingSlide((s) => ({ ...s, button_url: e.target.value }))}
                    placeholder="#catalog-section or /category/..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium"
                  />
                </div>
              </div>

              {/* Order & Scheduling */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block mb-1">Display Order</label>
                  <input
                    type="number"
                    min="1"
                    value={editingSlide.display_order || 1}
                    onChange={(e) => setEditingSlide((s) => ({ ...s, display_order: parseInt(e.target.value || '1', 10) }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
                <div>
                  <label className="block mb-1">Start Date (Optional)</label>
                  <input
                    type="date"
                    value={editingSlide.start_at ? editingSlide.start_at.substring(0, 10) : ''}
                    onChange={(e) => setEditingSlide((s) => ({ ...s, start_at: e.target.value ? new Date(e.target.value).toISOString() : undefined }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block mb-1">End Date (Optional)</label>
                  <input
                    type="date"
                    value={editingSlide.end_at ? editingSlide.end_at.substring(0, 10) : ''}
                    onChange={(e) => setEditingSlide((s) => ({ ...s, end_at: e.target.value ? new Date(e.target.value).toISOString() : undefined }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <input
                  type="checkbox"
                  id="slide_active_check"
                  checked={editingSlide.is_active ?? true}
                  onChange={(e) => setEditingSlide((s) => ({ ...s, is_active: e.target.checked }))}
                  className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500"
                />
                <label htmlFor="slide_active_check" className="cursor-pointer">
                  {isFrench ? 'Bannière active immédiatement' : 'Banner active on store'}
                </label>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  {isFrench ? 'Annuler' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold"
                >
                  {isFrench ? 'Enregistrer' : 'Save Banner'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}
    </AdminLayout>
  );
};
