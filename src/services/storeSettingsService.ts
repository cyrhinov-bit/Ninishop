import { supabase } from './supabaseClient';
import { normalizeWhatsAppNumber } from '../utils/currency';

export interface StoreSettings {
  storeName: string;
  whatsappNumber: string;
  whatsappCountryCode: string;
  whatsappIntroEn: string;
  whatsappIntroFr: string;
  enableWhatsappOrders: boolean;
  defaultCurrency: string;
  carouselAutoplay: boolean;
  carouselIntervalMs: number;
  announcementEnabled: boolean;
  announcementMessageEn: string;
  announcementMessageFr: string;
  announcementCtaLabelEn: string;
  announcementCtaLabelFr: string;
  announcementCtaUrl: string;
  announcementStartAt: string | null;
  announcementEndAt: string | null;
}

/**
 * Last-resort values used only while the store_settings row is loading.
 * The database row is always the source of truth in production.
 */
const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'NiniShop',
  whatsappNumber: '15551234567',
  whatsappCountryCode: '+1',
  whatsappIntroEn: 'Hello NiniShop, I would like to place the following order:',
  whatsappIntroFr: 'Bonjour NiniShop, je souhaite passer la commande suivante :',
  enableWhatsappOrders: true,
  defaultCurrency: 'USD',
  carouselAutoplay: true,
  carouselIntervalMs: 5000,
  announcementEnabled: false,
  announcementMessageEn: '',
  announcementMessageFr: '',
  announcementCtaLabelEn: '',
  announcementCtaLabelFr: '',
  announcementCtaUrl: '',
  announcementStartAt: null,
  announcementEndAt: null,
};

export const DEFAULT_STORE_SETTINGS = DEFAULT_SETTINGS;

export const storeSettingsService = {
  async getSettings(): Promise<StoreSettings> {
    const { data, error } = await supabase
      .from('store_settings')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      if (error) console.error('Unable to load store settings', error.message);
      return DEFAULT_SETTINGS;
    }

    return {
      storeName: data.store_name,
      whatsappNumber: data.whatsapp_number,
      whatsappCountryCode: data.whatsapp_country_code,
      whatsappIntroEn: data.whatsapp_intro_en,
      whatsappIntroFr: data.whatsapp_intro_fr,
      enableWhatsappOrders: data.enable_whatsapp_orders,
      defaultCurrency: data.default_currency || 'USD',
      carouselAutoplay: data.carousel_autoplay,
      carouselIntervalMs: data.carousel_interval_ms,
      announcementEnabled: data.announcement_enabled,
      announcementMessageEn: data.announcement_message_en,
      announcementMessageFr: data.announcement_message_fr,
      announcementCtaLabelEn: data.announcement_cta_label_en,
      announcementCtaLabelFr: data.announcement_cta_label_fr,
      announcementCtaUrl: data.announcement_cta_url,
      announcementStartAt: data.announcement_start_at,
      announcementEndAt: data.announcement_end_at,
    };
  },

  async updateSettings(settings: StoreSettings): Promise<StoreSettings> {
    const normalizedSettings = {
      ...settings,
      whatsappNumber: normalizeWhatsAppNumber(
        settings.whatsappNumber,
        settings.whatsappCountryCode
      ),
    };

    const { data: existing, error: readError } = await supabase
      .from('store_settings')
      .select('id')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (readError) throw new Error(readError.message);

    const payload = {
      store_name: normalizedSettings.storeName,
      whatsapp_number: normalizedSettings.whatsappNumber,
      whatsapp_country_code: normalizedSettings.whatsappCountryCode,
      whatsapp_intro_en: normalizedSettings.whatsappIntroEn,
      whatsapp_intro_fr: normalizedSettings.whatsappIntroFr,
      enable_whatsapp_orders: normalizedSettings.enableWhatsappOrders,
      default_currency: 'USD',
      carousel_autoplay: normalizedSettings.carouselAutoplay,
      carousel_interval_ms: normalizedSettings.carouselIntervalMs,
      announcement_enabled: normalizedSettings.announcementEnabled,
      announcement_message_en: normalizedSettings.announcementMessageEn,
      announcement_message_fr: normalizedSettings.announcementMessageFr,
      announcement_cta_label_en: normalizedSettings.announcementCtaLabelEn,
      announcement_cta_label_fr: normalizedSettings.announcementCtaLabelFr,
      announcement_cta_url: normalizedSettings.announcementCtaUrl,
      announcement_start_at: normalizedSettings.announcementStartAt,
      announcement_end_at: normalizedSettings.announcementEndAt,
    };

    const { error } = existing?.id
      ? await supabase.from('store_settings').update(payload).eq('id', existing.id)
      : await supabase.from('store_settings').insert(payload);

    if (error) throw new Error(error.message);

    return normalizedSettings;
  },
};
