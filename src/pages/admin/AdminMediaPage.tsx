import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  Upload, 
  Trash2, 
  Copy, 
  Check, 
  Image as ImageIcon, 
  Folder 
} from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { mediaService, MediaAsset, MediaFolder } from '../../services/mediaService';
import { getErrorMessage } from '../../utils/errors';

export const AdminMediaPage: React.FC = () => {
  const { i18n } = useTranslation();
  const [mediaItems, setMediaItems] = useState<MediaAsset[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);
  const [newFileName, setNewFileName] = useState<string>('');
  const [newFile, setNewFile] = useState<File | null>(null);
  const [newFileFolder, setNewFileFolder] = useState<MediaFolder>('products');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);

  const isFrench = i18n.language.startsWith('fr');

  useEffect(() => {
    mediaService
      .listMedia()
      .then(setMediaItems)
      .catch((err) => {
        setActionError(
          getErrorMessage(
            err,
            isFrench ? 'Impossible de charger la médiathèque.' : 'Unable to load the media library.'
          )
        );
      });
  }, [isFrench]);

  const handleCopy = (url: string, id: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(isFrench ? `Supprimer le fichier "${name}" ?` : `Delete media file "${name}"?`)) {
      setActionError(null);
      try {
        await mediaService.deleteMedia(id);
        setMediaItems((prev) => prev.filter((m) => m.id !== id));
      } catch (err) {
        setActionError(
          getErrorMessage(
            err,
            isFrench ? 'Impossible de supprimer le fichier.' : 'Unable to delete the media file.'
          )
        );
      }
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setUploading(true);

    try {
      let created: MediaAsset;

      if (newFile) {
        created = await mediaService.uploadFile(newFile, newFileFolder);
      } else {
        setUploadError(
          isFrench
            ? 'Veuillez sélectionner un fichier image.'
            : 'Please select an image file.'
        );
        return;
      }

      setMediaItems((prev) => [created, ...prev]);
      setIsUploadOpen(false);
      setNewFileName('');
      setNewFile(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to upload the image.');
    } finally {
      setUploading(false);
    }
  };

  const filteredMedia = selectedFolder === 'all'
    ? mediaItems
    : mediaItems.filter((m) => m.folder === selectedFolder);

  const folders = [
    { key: 'all', label: isFrench ? 'Tous les fichiers' : 'All Media' },
    { key: 'banners', label: isFrench ? 'Bannières Carrousel' : 'Banners' },
    { key: 'products', label: isFrench ? 'Articles & Produits' : 'Products' },
    { key: 'categories', label: isFrench ? 'Catégories' : 'Categories' },
  ];

  return (
    <AdminLayout
      title={isFrench ? 'Médiathèque & Fichiers' : 'Media Library & Assets'}
      subtitle={isFrench ? 'Stockage Supabase des visuels produits, bannières et logos' : 'Supabase storage explorer for product imagery, banners and branding'}
      actionButton={
        <button
          onClick={() => setIsUploadOpen(true)}
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-sm transition"
        >
          <Upload className="w-4 h-4" />
          <span>{isFrench ? 'Ajouter une Image' : 'Add Media Asset'}</span>
        </button>
      }
    >
      <div className="space-y-6">

        {actionError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
            {actionError}
          </div>
        )}
        
        {/* Folder Navigation Tabs */}
        <div className="flex items-center space-x-2 overflow-x-auto pb-2 border-b border-slate-200">
          {folders.map((f) => (
            <button
              key={f.key}
              onClick={() => setSelectedFolder(f.key)}
              className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
                selectedFolder === f.key
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
              }`}
            >
              <Folder className="w-3.5 h-3.5" />
              <span>{f.label}</span>
            </button>
          ))}
        </div>

        {/* Media Grid */}
        {filteredMedia.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center text-xs font-bold text-slate-400">
            {isFrench ? 'Aucun fichier dans ce dossier.' : 'No files in this folder yet.'}
          </div>
        ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filteredMedia.map((item) => (
            <div
              key={item.id}
              className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition flex flex-col justify-between"
            >
              {/* Image Preview Container */}
              <div className="relative aspect-square bg-slate-100 overflow-hidden">
                <img
                  src={item.url}
                  alt={item.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
                
                {/* Overlay Action Buttons */}
                <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2">
                  <button
                    onClick={() => handleCopy(item.url, item.id)}
                    className="p-2 rounded-xl bg-white text-slate-800 hover:bg-orange-50 hover:text-orange-600 shadow-md transition"
                    title={isFrench ? 'Copier l’URL' : 'Copy URL'}
                  >
                    {copiedId === item.id ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => handleDelete(item.id, item.name)}
                    className="p-2 rounded-xl bg-white text-slate-800 hover:bg-rose-50 hover:text-rose-600 shadow-md transition"
                    title={isFrench ? 'Supprimer' : 'Delete'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Metadata */}
              <div className="p-3">
                <span className="text-xs font-bold text-slate-900 block truncate" title={item.name}>
                  {item.name}
                </span>
                <div className="flex items-center justify-between mt-1 text-[10px] text-slate-400">
                  <span className="uppercase font-semibold">{item.folder}</span>
                  <span>{item.sizeFormatted}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
        )}

      </div>

      {/* Upload Modal */}
      {isUploadOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-4">
            <h3 className="text-base font-black text-slate-900 flex items-center space-x-2">
              <ImageIcon className="w-5 h-5 text-orange-600" />
              <span>{isFrench ? 'Ajouter une Image' : 'Add Media Asset'}</span>
            </h3>

            <form onSubmit={handleUploadSubmit} className="space-y-4 text-xs font-bold text-slate-700">
              <div>
                <label className="block mb-1">
                  {isFrench ? 'Fichier image *' : 'Image file *'}
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    setNewFile(file);
                    if (file && !newFileName) setNewFileName(file.name);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium bg-white file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-900 file:text-white file:text-[11px] file:font-bold"
                />
                <p className="mt-1 text-[10px] font-medium text-slate-400">
                  {isFrench
                    ? 'JPG, PNG ou WebP — 8 MB maximum.'
                    : 'JPG, PNG or WebP — 8 MB maximum.'}
                </p>
              </div>

              <div>
                <label className="block mb-1">Category / Folder</label>
                <select
                  value={newFileFolder}
                  onChange={(e) => setNewFileFolder(e.target.value as MediaFolder)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="banners">Banners (Hero)</option>
                  <option value="products">Products</option>
                  <option value="categories">Categories</option>
                </select>
              </div>

              {uploadError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {uploadError}
                </div>
              )}

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsUploadOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  {isFrench ? 'Annuler' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white disabled:opacity-60"
                >
                  {uploading
                    ? (isFrench ? 'Téléversement...' : 'Uploading...')
                    : (isFrench ? 'Téléverser' : 'Upload')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
