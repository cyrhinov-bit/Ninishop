import { supabase } from './supabaseClient';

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
    };
  },

  async updateSettings(settings: StoreSettings): Promise<StoreSettings> {
    const { data: existing, error: readError } = await supabase
      .from('store_settings')
      .select('id')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (readError) throw new Error(readError.message);

    const payload = {
      store_name: settings.storeName,
      whatsapp_number: settings.whatsappNumber,
      whatsapp_country_code: settings.whatsappCountryCode,
      whatsapp_intro_en: settings.whatsappIntroEn,
      whatsapp_intro_fr: settings.whatsappIntroFr,
      enable_whatsapp_orders: settings.enableWhatsappOrders,
      default_currency: 'USD',
      carousel_autoplay: settings.carouselAutoplay,
      carousel_interval_ms: settings.carouselIntervalMs,
    };

    const { error } = existing?.id
      ? await supabase.from('store_settings').update(payload).eq('id', existing.id)
      : await supabase.from('store_settings').insert(payload);

    if (error) throw new Error(error.message);

    return settings;
  },
};
