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
import { storeSettingsService, StoreSettings } from '../../services/storeSettingsService';
import {
  DEFAULT_STORE_ANNOUNCEMENTS,
  StoreAnnouncement,
  storeAnnouncementService,
} from '../../services/storeAnnouncementService';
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

interface AnnouncementEditorProps {
  announcement: StoreAnnouncement;
  isFrench: boolean;
  onChange: (updates: Partial<StoreAnnouncement>) => void;
}

const AnnouncementEditor: React.FC<AnnouncementEditorProps> = ({
  announcement,
  isFrench,
  onChange,
}) => {
  const sectionName = announcement.section === 'dish'
    ? (isFrench ? 'Cuisine' : 'Dishes')
    : (isFrench ? 'Marché Africain' : 'African Market');
  const previewMessage = isFrench
    ? announcement.messageFr || announcement.messageEn
    : announcement.messageEn || announcement.messageFr;
  const previewCtaLabel = isFrench
    ? announcement.ctaLabelFr || announcement.ctaLabelEn
    : announcement.ctaLabelEn || announcement.ctaLabelFr;

  return (
    <div className="space-y-6 border-t border-slate-100 pt-6">
      <div className="flex items-center justify-between gap-4">
        <h4 className="text-sm font-black text-slate-900">{sectionName}</h4>
        <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
          <input
            type="checkbox"
            checked={announcement.isEnabled}
            onChange={(e) => onChange({ isEnabled: e.target.checked })}
            className="h-4 w-4 rounded text-emerald-700 focus:ring-emerald-600"
          />
          {isFrench ? 'Afficher cette annonce' : 'Show this announcement'}
        </label>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Message en français
          </label>
          <textarea
            rows={3}
            maxLength={240}
            value={announcement.messageFr}
            onChange={(e) => onChange({ messageFr: e.target.value })}
            placeholder="Ex. Livraison gratuite ce week-end !"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Message in English
          </label>
          <textarea
            rows={3}
            maxLength={240}
            value={announcement.messageEn}
            onChange={(e) => onChange({ messageEn: e.target.value })}
            placeholder="e.g. Free delivery this weekend!"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>
      </div>
      <p className="-mt-4 text-[10px] text-slate-400">
        {isFrench
          ? 'Si le message est renseigné dans une seule langue, il sera utilisé dans les deux.'
          : 'If the message is provided in only one language, it will be used for both.'}
      </p>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Libellé du bouton (français)
          </label>
          <input
            type="text"
            maxLength={40}
            value={announcement.ctaLabelFr}
            onChange={(e) => onChange({ ctaLabelFr: e.target.value })}
            placeholder="En savoir plus"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Button label (English)
          </label>
          <input
            type="text"
            maxLength={40}
            value={announcement.ctaLabelEn}
            onChange={(e) => onChange({ ctaLabelEn: e.target.value })}
            placeholder="Learn more"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900"
          />
        </div>
      </div>
      <div>
        <label className="mb-1 block text-xs font-bold text-slate-700">
          {isFrench ? 'Lien du bouton (facultatif)' : 'Button link (optional)'}
        </label>
        <input
          type="text"
          maxLength={2048}
          value={announcement.ctaUrl}
          onChange={(e) => onChange({ ctaUrl: e.target.value })}
          placeholder="/category/offers or https://example.com"
          className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900"
        />
        <span className="mt-1 block text-[10px] text-slate-400">
          {isFrench
            ? 'Utilisez un chemin interne (ex. /category/offers) ou un lien http(s).'
            : 'Use an internal path (e.g. /category/offers) or an http(s) URL.'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            {isFrench ? 'Début d’affichage (facultatif)' : 'Display starts (optional)'}
          </label>
          <input
            type="datetime-local"
            value={toDateTimeInputValue(announcement.startAt)}
            onChange={(e) => onChange({ startAt: fromDateTimeInputValue(e.target.value) })}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            {isFrench ? 'Fin d’affichage (facultatif)' : 'Display ends (optional)'}
          </label>
          <input
            type="datetime-local"
            value={toDateTimeInputValue(announcement.endAt)}
            onChange={(e) => onChange({ endAt: fromDateTimeInputValue(e.target.value) })}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900"
          />
        </div>
      </div>

      <div>
        <p className="mb-2 block text-xs font-bold text-slate-700">
          {isFrench ? 'Aperçu' : 'Preview'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl bg-[#102e20] px-4 py-3 text-center text-sm font-semibold text-[#f6c95f]">
          <span>
            {previewMessage || (isFrench ? 'Votre annonce apparaîtra ici.' : 'Your announcement will appear here.')}
          </span>
          {previewCtaLabel && (
            <span className="rounded-lg bg-orange-600 px-3 py-1 text-xs font-bold text-white">
              {previewCtaLabel}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export const AdminSettingsPage: React.FC = () => {
  const { i18n } = useTranslation();
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [announcements, setAnnouncements] = useState<StoreAnnouncement[]>(
    DEFAULT_STORE_ANNOUNCEMENTS
  );

  const [loadingSettings, setLoadingSettings] = useState(true);
  const [loadingAnnouncements, setLoadingAnnouncements] = useState(true);
  const [announcementsReady, setAnnouncementsReady] = useState(false);
  const [announcementLoadError, setAnnouncementLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isFrench = i18n.language.startsWith('fr');

  useEffect(() => {
    let cancelled = false;
    setLoadingSettings(true);
    setLoadingAnnouncements(true);
    setAnnouncementsReady(false);
    setErrorMessage(null);
    setAnnouncementLoadError(null);

    storeSettingsService
      .getSettings()
      .then((loadedSettings) => {
        if (!cancelled) setSettings(loadedSettings);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMessage(
            getErrorMessage(
              err,
              isFrench ? 'Impossible de charger les paramètres.' : 'Unable to load settings.'
            )
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSettings(false);
      });

    storeAnnouncementService
      .getAnnouncements()
      .then((loadedAnnouncements) => {
        if (!cancelled) {
          setAnnouncements(loadedAnnouncements);
          setAnnouncementsReady(true);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setAnnouncementLoadError(
            getErrorMessage(
              err,
              isFrench ? 'Impossible de charger les annonces.' : 'Unable to load announcements.'
            )
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingAnnouncements(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isFrench]);

  const updateAnnouncement = (
    section: StoreAnnouncement['section'],
    updates: Partial<StoreAnnouncement>
  ) => {
    setAnnouncements((current) =>
      current.map((announcement) =>
        announcement.section === section
          ? { ...announcement, ...updates }
          : announcement
      )
    );
  };

  const updateSettings = (updates: Partial<StoreSettings>) => {
    setSettings((current) => current ? { ...current, ...updates } : current);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!settings) return;

    const cleanNum = normalizeWhatsAppNumber(
      settings.whatsappNumber,
      settings.whatsappCountryCode
    );
    if (
      cleanPhoneNumber(settings.whatsappCountryCode).length === 0 ||
      cleanNum.length < 10 ||
      cleanNum.length > 15
    ) {
      setErrorMessage(
        isFrench
          ? 'Saisissez un numéro WhatsApp valide (10 à 15 chiffres) et son indicatif international.'
          : 'Enter a valid WhatsApp number (10 to 15 digits) and its international country code.'
      );
      return;
    }

    const destinations = [
      {
        number: settings.whatsappDishNumber,
        countryCode: settings.whatsappDishCountryCode,
        name: isFrench ? 'Cuisine' : 'Dishes',
      },
      {
        number: settings.whatsappFoodProductNumber,
        countryCode: settings.whatsappFoodProductCountryCode,
        name: isFrench ? 'Marché africain' : 'African Market',
      },
    ];
    for (const destination of destinations) {
      const normalizedNumber = normalizeWhatsAppNumber(
        destination.number,
        destination.countryCode
      );
      if (
        cleanPhoneNumber(destination.countryCode).length === 0 ||
        normalizedNumber.length < 10 ||
        normalizedNumber.length > 15
      ) {
        setErrorMessage(
          isFrench
            ? `Saisissez un numéro WhatsApp valide (10 à 15 chiffres) pour ${destination.name}.`
            : `Enter a valid WhatsApp number (10 to 15 digits) for ${destination.name}.`
        );
        return;
      }
    }

    for (const announcement of announcementsReady ? announcements : []) {
      if (!announcement.isEnabled) continue;

      const sectionName = announcement.section === 'dish'
        ? (isFrench ? 'Cuisine' : 'Dishes')
        : (isFrench ? 'Marché africain' : 'African Market');
      if (!(announcement.messageEn ?? '').trim() && !(announcement.messageFr ?? '').trim()) {
        setErrorMessage(
          isFrench
            ? `Ajoutez un message en français ou en anglais pour ${sectionName}.`
            : `Add an English or French message for ${sectionName}.`
        );
        return;
      }

      const announcementStart = announcement.startAt ? Date.parse(announcement.startAt) : null;
      const announcementEnd = announcement.endAt ? Date.parse(announcement.endAt) : null;
      if (
        announcementStart !== null &&
        announcementEnd !== null &&
        announcementEnd <= announcementStart
      ) {
        setErrorMessage(
          isFrench
            ? `La date de fin doit être postérieure à la date de début pour ${sectionName}.`
            : `The end date must be later than the start date for ${sectionName}.`
        );
        return;
      }

      const announcementUrl = (announcement.ctaUrl ?? '').trim();
      const hasAnnouncementCtaLabel = Boolean(
        (announcement.ctaLabelEn ?? '').trim() || (announcement.ctaLabelFr ?? '').trim()
      );
      if (Boolean(announcementUrl) !== hasAnnouncementCtaLabel) {
        setErrorMessage(
          isFrench
            ? `Renseignez à la fois un lien et au moins un libellé de bouton pour ${sectionName}, ou laissez les deux vides.`
            : `Provide both a link and at least one button label for ${sectionName}, or leave both empty.`
        );
        return;
      }

      const isInternalAnnouncementUrl =
        announcementUrl.startsWith('/') && !announcementUrl.startsWith('//');
      const isExternalAnnouncementUrl = /^https?:\/\/\S+$/i.test(announcementUrl);
      if (announcementUrl && !isInternalAnnouncementUrl && !isExternalAnnouncementUrl) {
        setErrorMessage(
          isFrench
            ? `Le lien de ${sectionName} doit être interne ou commencer par http:// ou https://.`
            : `The ${sectionName} link must be internal or start with http:// or https://.`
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
      if (announcementsReady) {
        await storeAnnouncementService.saveAnnouncements(announcements);
      }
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

  if (loadingSettings || !settings) {
    return (
      <AdminLayout
        title={isFrench ? 'Paramètres de la Boutique' : 'Store Settings'}
        subtitle={isFrench ? 'Configurez le numéro WhatsApp récepteur et les options globales' : 'Configure destination WhatsApp number, store defaults, and hero speed'}
      >
        {loadingSettings ? (
          <div className="py-16 text-center text-sm font-semibold text-slate-500">
            {isFrench ? 'Chargement des paramètres réels...' : 'Loading current store settings...'}
          </div>
        ) : (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-800">
            {errorMessage || (isFrench ? 'Impossible de charger les paramètres.' : 'Unable to load settings.')}
          </div>
        )}
      </AdminLayout>
    );
  }

  const previewClean = normalizeWhatsAppNumber(
    settings.whatsappNumber,
    settings.whatsappCountryCode
  );
  const previewDishClean = normalizeWhatsAppNumber(
    settings.whatsappDishNumber,
    settings.whatsappDishCountryCode
  );
  const previewFoodProductClean = normalizeWhatsAppNumber(
    settings.whatsappFoodProductNumber,
    settings.whatsappFoodProductCountryCode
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
                {isFrench ? 'WhatsApp général de la boutique *' : 'General store WhatsApp contact *'}
              </label>
              <input
                type="text"
                required
                value={settings.whatsappNumber}
                onChange={(e) => updateSettings({ whatsappNumber: e.target.value })}
                placeholder="15551234567"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono font-bold text-slate-900 focus:ring-2 focus:ring-orange-500 focus:outline-none"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                {isFrench ? 'Contact utilisé dans l’en-tête et le pied de page :' : 'Contact shown in the store header and footer:'}{' '}
                <code className="text-emerald-600 font-bold">https://wa.me/{previewClean}</code>
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Country Code
              </label>
              <input
                type="text"
                value={settings.whatsappCountryCode}
                onChange={(e) => updateSettings({ whatsappCountryCode: e.target.value })}
                placeholder="+1"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-4 border-t border-slate-100 pt-5">
            <div>
              <h4 className="text-xs font-black text-slate-900">
                {isFrench ? 'Destinations des commandes' : 'Order destinations'}
              </h4>
              <p className="mt-1 text-[10px] text-slate-500">
                {isFrench
                  ? 'Les commandes Cuisine et Marché africain sont envoyées à des numéros distincts. Un panier mixte crée deux commandes.'
                  : 'Dishes and African Market orders go to separate numbers. A mixed cart creates two orders.'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="space-y-3 rounded-2xl border border-slate-200 p-4">
                <h5 className="text-xs font-black text-slate-800">
                  {isFrench ? 'Cuisine (Dishes)' : 'Dishes'}
                </h5>
                <div>
                  <label className="mb-1 block text-[10px] font-bold text-slate-600">
                    {isFrench ? 'Numéro WhatsApp *' : 'WhatsApp number *'}
                  </label>
                  <input
                    type="tel"
                    required
                    value={settings.whatsappDishNumber}
                    onChange={(e) => updateSettings({ whatsappDishNumber: e.target.value })}
                    placeholder="5551234567"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold text-slate-600">
                    {isFrench ? 'Indicatif international *' : 'International country code *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.whatsappDishCountryCode}
                    onChange={(e) => updateSettings({ whatsappDishCountryCode: e.target.value })}
                    placeholder="+1"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
                <p className="text-[10px] text-slate-500">
                  wa.me/<span className="font-bold text-emerald-700">{previewDishClean}</span>
                </p>
              </div>

              <div className="space-y-3 rounded-2xl border border-slate-200 p-4">
                <h5 className="text-xs font-black text-slate-800">
                  {isFrench ? 'Marché Africain' : 'African Market'}
                </h5>
                <div>
                  <label className="mb-1 block text-[10px] font-bold text-slate-600">
                    {isFrench ? 'Numéro WhatsApp *' : 'WhatsApp number *'}
                  </label>
                  <input
                    type="tel"
                    required
                    value={settings.whatsappFoodProductNumber}
                    onChange={(e) => updateSettings({ whatsappFoodProductNumber: e.target.value })}
                    placeholder="5551234567"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold text-slate-600">
                    {isFrench ? 'Indicatif international *' : 'International country code *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.whatsappFoodProductCountryCode}
                    onChange={(e) => updateSettings({ whatsappFoodProductCountryCode: e.target.value })}
                    placeholder="+1"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
                <p className="text-[10px] text-slate-500">
                  wa.me/<span className="font-bold text-emerald-700">{previewFoodProductClean}</span>
                </p>
              </div>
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
                onChange={(e) => updateSettings({ whatsappIntroEn: e.target.value })}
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
                onChange={(e) => updateSettings({ whatsappIntroFr: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium"
              />
            </div>
          </div>

          <div className="pt-2">
            <label className="flex items-center space-x-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.enableWhatsappOrders}
                onChange={(e) => updateSettings({ enableWhatsappOrders: e.target.checked })}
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
                onChange={(e) => updateSettings({ storeName: e.target.value })}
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
                onChange={(e) => updateSettings({ carouselIntervalMs: parseInt(e.target.value || '5000', 10) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">Default: 5000ms (5 seconds)</span>
            </div>

            <div className="flex items-center pt-6">
              <label className="flex items-center space-x-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.carouselAutoplay}
                  onChange={(e) => updateSettings({ carouselAutoplay: e.target.checked })}
                  className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500"
                />
                <span className="text-xs font-bold text-slate-800">
                  {isFrench ? 'Activer le défilement automatique' : 'Enable auto-scrolling on public store'}
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* Section 4: Public Announcement Banners */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <Megaphone className="w-5 h-5 text-cuisine-gold" />
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
              {isFrench ? '4. Annonces par section' : '4. Section Announcements'}
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            {isFrench
              ? 'Chaque annonce s’affiche uniquement dans sa section : Cuisine ou Marché Africain.'
              : 'Each announcement appears only in its section: Dishes or African Market.'}
          </p>
          {loadingAnnouncements ? (
            <p className="py-4 text-center text-xs font-semibold text-slate-500">
              {isFrench ? 'Chargement des annonces...' : 'Loading announcements...'}
            </p>
          ) : announcementLoadError ? (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-800">
              {announcementLoadError}
            </div>
          ) : (
            announcements.map((announcement) => (
              <AnnouncementEditor
                key={announcement.section}
                announcement={announcement}
                isFrench={isFrench}
                onChange={(updates) => updateAnnouncement(announcement.section, updates)}
              />
            ))
          )}
        </div>

        {/* Save CTA */}
        <div className="flex items-center justify-end pt-4">
          <button
            type="submit"
            disabled={saving || loadingAnnouncements}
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
