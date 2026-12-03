import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  MessageCircle, 
  Store, 
  Sliders, 
  Megaphone,
  Save, 
  Check, 
  Lock
} from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { storeSettingsService, StoreSettings, DEFAULT_STORE_SETTINGS } from '../../services/storeSettingsService';
import { cleanPhoneNumber, normalizeWhatsAppNumber } from '../../utils/currency';
import { getErrorMessage } from '../../utils/errors';

const toDateTimeInputValue = (value: string | null): string => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
};

const fromDateTimeInputValue = (value: string): string | null => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

export const AdminSettingsPage: React.FC = () => {
  const { i18n } = useTranslation();
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isFrench = i18n.language.startsWith('fr');

  useEffect(() => {
    storeSettingsService.getSettings().then(setSettings);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanNum = normalizeWhatsAppNumber(
      settings.whatsappNumber,
      settings.whatsappCountryCode
    );
    if (cleanPhoneNumber(settings.whatsappCountryCode).length === 0 || cleanNum.length < 10) {
      setErrorMessage(
        isFrench
          ? 'Saisissez un numéro WhatsApp valide et son indicatif international (ex. numéro local + indicatif +1).'
          : 'Enter a valid WhatsApp number and its international country code (e.g. local number +1).'
      );
      return;
    }

    if (
      settings.announcementEnabled &&
      !settings.announcementMessageEn.trim() &&
      !settings.announcementMessageFr.trim()
    ) {
      setErrorMessage(
        isFrench
          ? 'Ajoutez un message en français ou en anglais pour activer la bande d’annonce.'
          : 'Add an English or French message before enabling the announcement banner.'
      );
      return;
    }

    if (settings.announcementEnabled) {
      const announcementStart = settings.announcementStartAt
        ? Date.parse(settings.announcementStartAt)
        : null;
      const announcementEnd = settings.announcementEndAt
        ? Date.parse(settings.announcementEndAt)
        : null;
      if (
        announcementStart !== null &&
        announcementEnd !== null &&
        announcementEnd <= announcementStart
      ) {
        setErrorMessage(
          isFrench
            ? 'La date de fin doit être postérieure à la date de début.'
            : 'The end date must be later than the start date.'
        );
        return;
      }

      const announcementUrl = settings.announcementCtaUrl.trim();
      const hasAnnouncementCtaLabel = Boolean(
        settings.announcementCtaLabelEn.trim() || settings.announcementCtaLabelFr.trim()
      );
      if (Boolean(announcementUrl) !== hasAnnouncementCtaLabel) {
        setErrorMessage(
          isFrench
            ? 'Renseignez à la fois un lien et au moins un libellé de bouton, ou laissez les deux vides.'
            : 'Provide both a link and at least one button label, or leave both empty.'
        );
        return;
      }

      const isInternalAnnouncementUrl =
        announcementUrl.startsWith('/') && !announcementUrl.startsWith('//');
      const isExternalAnnouncementUrl = /^https?:\/\/\S+$/i.test(announcementUrl);
      if (announcementUrl && !isInternalAnnouncementUrl && !isExternalAnnouncementUrl) {
        setErrorMessage(
          isFrench
            ? 'Le lien doit être une adresse interne ou commencer par http:// ou https://.'
            : 'The link must be an internal path or start with http:// or https://.'
        );
        return;
      }
    }

    setSaving(true);
    try {
      const updatedSettings = await storeSettingsService.updateSettings({
        ...settings,
        whatsappNumber: cleanNum,
      });
      setSettings(updatedSettings);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      setErrorMessage(
        getErrorMessage(
          err,
          isFrench ? 'Impossible d’enregistrer les paramètres.' : 'Unable to save the settings.'
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const previewClean = normalizeWhatsAppNumber(
    settings.whatsappNumber,
    settings.whatsappCountryCode
  );

  return (
    <AdminLayout
      title={isFrench ? 'Paramètres de la Boutique' : 'Store Settings'}
      subtitle={isFrench ? 'Configurez le numéro WhatsApp récepteur et les options globales' : 'Configure destination WhatsApp number, store defaults, and hero speed'}
    >
      {errorMessage && (
        <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
          {errorMessage}
        </div>
      )}
      <form onSubmit={handleSubmit} className="max-w-4xl space-y-8">
        
        {/* Section 1: WhatsApp Commerce Settings (CORE FEATURE) */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <MessageCircle className="w-5 h-5 text-emerald-600" />
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
              {isFrench ? '1. Configuration Commandes WhatsApp' : '1. WhatsApp Commerce Configuration'}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Admin Destination WhatsApp Number *
              </label>
              <input
                type="text"
                required
                value={settings.whatsappNumber}
                onChange={(e) => setSettings((s) => ({ ...s, whatsappNumber: e.target.value }))}
                placeholder="15551234567"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono font-bold text-slate-900 focus:ring-2 focus:ring-orange-500 focus:outline-none"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Normalized URL destination: <code className="text-emerald-600 font-bold">https://wa.me/{previewClean}</code>
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Country Code
              </label>
              <input
                type="text"
                value={settings.whatsappCountryCode}
                onChange={(e) => setSettings((s) => ({ ...s, whatsappCountryCode: e.target.value }))}
                placeholder="+1"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Bilingual Intro Text */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Default Intro Text (English)
              </label>
              <input
                type="text"
                value={settings.whatsappIntroEn}
                onChange={(e) => setSettings((s) => ({ ...s, whatsappIntroEn: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Texte d'introduction (Français)
              </label>
              <input
                type="text"
                value={settings.whatsappIntroFr}
                onChange={(e) => setSettings((s) => ({ ...s, whatsappIntroFr: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium"
              />
            </div>
          </div>

          <div className="pt-2">
            <label className="flex items-center space-x-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.enableWhatsappOrders}
                onChange={(e) => setSettings((s) => ({ ...s, enableWhatsappOrders: e.target.checked }))}
                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
              />
              <span className="text-xs font-bold text-slate-800">
                {isFrench ? 'Autoriser les commandes WhatsApp' : 'Enable WhatsApp checkout on store'}
              </span>
            </label>
          </div>
        </div>

        {/* Section 2: General Store & Currency */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <Store className="w-5 h-5 text-orange-600" />
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
              {isFrench ? '2. Identité de la Boutique & Devise' : '2. Store Identity & Currency'}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Store Name *
              </label>
              <input
                type="text"
                required
                value={settings.storeName}
                onChange={(e) => setSettings((s) => ({ ...s, storeName: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                <span>Base Currency (Fixed)</span>
                <Lock className="w-3.5 h-3.5 text-slate-400" />
              </label>
              <input
                type="text"
                disabled
                value="USD ($) - United States Dollar"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-sm font-mono font-bold text-slate-500 cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Hero Carousel Display Preferences */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <Sliders className="w-5 h-5 text-amber-600" />
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
              {isFrench ? '3. Paramètres du Carrousel Vedette' : '3. Hero Carousel Parameters'}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Autoplay Interval (milliseconds)
              </label>
              <input
                type="number"
                min="2000"
                step="500"
                value={settings.carouselIntervalMs}
                onChange={(e) => setSettings((s) => ({ ...s, carouselIntervalMs: parseInt(e.target.value || '5000', 10) }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">Default: 5000ms (5 seconds)</span>
            </div>

            <div className="flex items-center pt-6">
              <label className="flex items-center space-x-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.carouselAutoplay}
                  onChange={(e) => setSettings((s) => ({ ...s, carouselAutoplay: e.target.checked }))}
                  className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500"
                />
                <span className="text-xs font-bold text-slate-800">
                  {isFrench ? 'Activer le défilement automatique' : 'Enable auto-scrolling on public store'}
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* Section 4: Public Announcement Banner */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <Megaphone className="w-5 h-5 text-cuisine-gold" />
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
              {isFrench ? '4. Bande d’annonce' : '4. Announcement Banner'}
            </h3>
          </div>

          <label className="flex items-center space-x-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.announcementEnabled}
              onChange={(e) => setSettings((s) => ({ ...s, announcementEnabled: e.target.checked }))}
              className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-600"
            />
            <span className="text-xs font-bold text-slate-800">
              {isFrench ? 'Afficher la bande d’annonce sur le site' : 'Show the announcement banner on the store'}
            </span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Message en français
              </label>
              <textarea
                rows={3}
                maxLength={240}
                value={settings.announcementMessageFr}
                onChange={(e) => setSettings((s) => ({ ...s, announcementMessageFr: e.target.value }))}
                placeholder="Ex. Livraison gratuite ce week-end !"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:ring-2 focus:ring-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Message in English
              </label>
              <textarea
                rows={3}
                maxLength={240}
                value={settings.announcementMessageEn}
                onChange={(e) => setSettings((s) => ({ ...s, announcementMessageEn: e.target.value }))}
                placeholder="e.g. Free delivery this weekend!"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:ring-2 focus:ring-emerald-700 focus:outline-none"
              />
            </div>
          </div>
          <p className="-mt-4 text-[10px] text-slate-400">
            {isFrench
              ? 'Si le message est renseigné dans une seule langue, il sera utilisé dans les deux.'
              : 'If the message is provided in only one language, it will be used for both.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Libellé du bouton (français)
              </label>
              <input
                type="text"
                maxLength={40}
                value={settings.announcementCtaLabelFr}
                onChange={(e) => setSettings((s) => ({ ...s, announcementCtaLabelFr: e.target.value }))}
                placeholder="En savoir plus"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Button label (English)
              </label>
              <input
                type="text"
                maxLength={40}
                value={settings.announcementCtaLabelEn}
                onChange={(e) => setSettings((s) => ({ ...s, announcementCtaLabelEn: e.target.value }))}
                placeholder="Learn more"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isFrench ? 'Lien du bouton (facultatif)' : 'Button link (optional)'}
            </label>
            <input
              type="text"
              maxLength={2048}
              value={settings.announcementCtaUrl}
              onChange={(e) => setSettings((s) => ({ ...s, announcementCtaUrl: e.target.value }))}
              placeholder="/category/offers or https://example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900"
            />
            <span className="text-[10px] text-slate-400 mt-1 block">
              {isFrench
                ? 'Utilisez un chemin interne (ex. /category/offers) ou un lien http(s).'
                : 'Use an internal path (e.g. /category/offers) or an http(s) URL.'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isFrench ? 'Début d’affichage (facultatif)' : 'Display starts (optional)'}
              </label>
              <input
                type="datetime-local"
                value={toDateTimeInputValue(settings.announcementStartAt)}
                onChange={(e) => setSettings((s) => ({
                  ...s,
                  announcementStartAt: fromDateTimeInputValue(e.target.value),
                }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isFrench ? 'Fin d’affichage (facultatif)' : 'Display ends (optional)'}
              </label>
              <input
                type="datetime-local"
                value={toDateTimeInputValue(settings.announcementEndAt)}
                onChange={(e) => setSettings((s) => ({
                  ...s,
                  announcementEndAt: fromDateTimeInputValue(e.target.value),
                }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900"
              />
            </div>
          </div>

          <div>
            <p className="block text-xs font-bold text-slate-700 mb-2">
              {isFrench ? 'Aperçu' : 'Preview'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl bg-[#102e20] px-4 py-3 text-center text-sm font-semibold text-[#f6c95f]">
              <span>
                {(isFrench
                  ? settings.announcementMessageFr || settings.announcementMessageEn
                  : settings.announcementMessageEn || settings.announcementMessageFr
                ) || (isFrench ? 'Votre annonce apparaîtra ici.' : 'Your announcement will appear here.')}
              </span>
              {(settings.announcementCtaLabelFr || settings.announcementCtaLabelEn) && (
                <span className="rounded-lg bg-orange-600 px-3 py-1 text-xs font-bold text-white">
                  {(isFrench
                    ? settings.announcementCtaLabelFr || settings.announcementCtaLabelEn
                    : settings.announcementCtaLabelEn || settings.announcementCtaLabelFr)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Save CTA */}
        <div className="flex items-center justify-end pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center space-x-2 px-8 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-md transition"
          >
            {saveSuccess ? (
              <>
                <Check className="w-4 h-4 text-white" />
                <span>Saved successfully!</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save All Settings'}</span>
              </>
            )}
          </button>
        </div>

      </form>
    </AdminLayout>
  );
};
