import React, { useEffect, useMemo, useState } from 'react';
import { X, Loader2, ImageOff, Check, RefreshCw } from 'lucide-react';
import { mediaService, MediaAsset, MediaFolder } from '../../services/mediaService';
import { getErrorMessage } from '../../utils/errors';

type FolderFilter = 'all' | MediaFolder;

interface MediaPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
  selectedUrl?: string;
  isFrench: boolean;
}

const FOLDERS: { key: FolderFilter; en: string; fr: string }[] = [
  { key: 'all', en: 'All', fr: 'Tout' },
  { key: 'products', en: 'Products', fr: 'Produits' },
  { key: 'banners', en: 'Banners', fr: 'Bannières' },
  { key: 'categories', en: 'Categories', fr: 'Catégories' },
];

export const MediaPickerModal: React.FC<MediaPickerModalProps> = ({
  isOpen,
  onClose,
  onSelect,
  selectedUrl,
  isFrench,
}) => {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [folder, setFolder] = useState<FolderFilter>('all');

  const loadAssets = async () => {
    setLoading(true);
    setError(null);
    try {
      setAssets(await mediaService.listMedia());
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          isFrench ? 'Impossible de charger la médiathèque.' : 'Unable to load the media library.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setFolder('all');
    loadAssets();
    // loadAssets is intentionally called only when the modal opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const filteredAssets = useMemo(
    () => (folder === 'all' ? assets : assets.filter((asset) => asset.folder === folder)),
    [assets, folder]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-4xl max-h-[85vh] shadow-2xl flex flex-col overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div>
            <h3 className="text-base font-black text-slate-900">
              {isFrench ? 'Choisir une image' : 'Choose an image'}
            </h3>
            <p className="text-[11px] text-slate-500 font-medium">
              {isFrench
                ? 'Sélectionnez un visuel depuis votre médiathèque.'
                : 'Pick a visual from your media library.'}
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={loadAssets}
              className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 transition"
              title={isFrench ? 'Rafraîchir' : 'Refresh'}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 transition"
              title={isFrench ? 'Fermer' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Folder tabs */}
        <div className="flex items-center space-x-2 px-5 py-3 border-b border-slate-100 overflow-x-auto">
          {FOLDERS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFolder(item.key)}
              className={`px-3.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition ${
                folder === item.key
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {isFrench ? item.fr : item.en}
            </button>
          ))}
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold mb-4">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center space-y-3 text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-orange-600" />
              <span className="text-xs font-bold uppercase tracking-wider">
                {isFrench ? 'Chargement...' : 'Loading...'}
              </span>
            </div>
          ) : filteredAssets.length === 0 ? (
            <div className="py-20 text-center space-y-2">
              <ImageOff className="w-8 h-8 mx-auto text-slate-300" />
              <p className="text-xs font-bold text-slate-600">
                {isFrench ? 'Aucune image dans ce dossier.' : 'No images in this folder.'}
              </p>
              <p className="text-[11px] text-slate-400 font-medium">
                {isFrench
                  ? 'Ajoutez des images depuis la page Médiathèque.'
                  : 'Add images from the Media Library page.'}
              </p>
              <a
                href="/admin/media"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center space-x-1.5 mt-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition"
              >
                {isFrench ? 'Ouvrir la médiathèque' : 'Open the media library'}
              </a>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {filteredAssets.map((asset) => {
                const isSelected = selectedUrl === asset.url;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => {
                      onSelect(asset.url);
                      onClose();
                    }}
                    className={`group relative rounded-2xl overflow-hidden border-2 text-left transition ${
                      isSelected
                        ? 'border-orange-500 ring-2 ring-orange-200'
                        : 'border-slate-200 hover:border-orange-300'
                    }`}
                  >
                    <div className="aspect-square bg-slate-100 overflow-hidden">
                      <img
                        src={asset.url}
                        alt={asset.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="p-2 bg-white">
                      <span
                        className="block text-[10px] font-bold text-slate-700 truncate"
                        title={asset.name}
                      >
                        {asset.name}
                      </span>
                      <span className="block text-[9px] text-slate-400 uppercase font-semibold">
                        {asset.folder} · {asset.sizeFormatted}
                      </span>
                    </div>
                    {isSelected && (
                      <span className="absolute top-2 right-2 p-1 rounded-full bg-orange-600 text-white shadow">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
