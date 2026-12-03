import { supabase } from './supabaseClient';
import { normalizeWhatsAppNumber } from '../utils/currency';

export interface StoreSettings {
  storeName: string;
  whatsappNumber: string;
  whatsappCountryCode: string;
  whatsappDishNumber: string;
  whatsappDishCountryCode: string;
  whatsappFoodProductNumber: string;
  whatsappFoodProductCountryCode: string;
  whatsappIntroEn: string;
  whatsappIntroFr: string;
  enableWhatsappOrders: boolean;
  defaultCurrency: string;
  carouselAutoplay: boolean;
  carouselIntervalMs: number;
}

/**
 * Public-store fallback values used while the store_settings row is loading.
 */
const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'NiniShop',
  whatsappNumber: '15551234567',
  whatsappCountryCode: '+1',
  whatsappDishNumber: '15551234567',
  whatsappDishCountryCode: '+1',
  whatsappFoodProductNumber: '15551234567',
  whatsappFoodProductCountryCode: '+1',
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

    if (error) throw new Error(error.message);
    if (!data) throw new Error('Store settings are not configured.');

    return {
      storeName: data.store_name,
      whatsappNumber: data.whatsapp_number,
      whatsappCountryCode: data.whatsapp_country_code,
      whatsappDishNumber: data.whatsapp_dish_number,
      whatsappDishCountryCode: data.whatsapp_dish_country_code,
      whatsappFoodProductNumber: data.whatsapp_food_product_number,
      whatsappFoodProductCountryCode: data.whatsapp_food_product_country_code,
      whatsappIntroEn: data.whatsapp_intro_en,
      whatsappIntroFr: data.whatsapp_intro_fr,
      enableWhatsappOrders: data.enable_whatsapp_orders,
      defaultCurrency: data.default_currency,
      carouselAutoplay: data.carousel_autoplay,
      carouselIntervalMs: data.carousel_interval_ms,
    };
  },

  async updateSettings(settings: StoreSettings): Promise<StoreSettings> {
    const normalizedSettings = {
      ...settings,
      whatsappNumber: normalizeWhatsAppNumber(
        settings.whatsappNumber,
        settings.whatsappCountryCode
      ),
      whatsappDishNumber: normalizeWhatsAppNumber(
        settings.whatsappDishNumber,
        settings.whatsappDishCountryCode
      ),
      whatsappFoodProductNumber: normalizeWhatsAppNumber(
        settings.whatsappFoodProductNumber,
        settings.whatsappFoodProductCountryCode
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
      whatsapp_dish_number: normalizedSettings.whatsappDishNumber,
      whatsapp_dish_country_code: normalizedSettings.whatsappDishCountryCode,
      whatsapp_food_product_number: normalizedSettings.whatsappFoodProductNumber,
      whatsapp_food_product_country_code: normalizedSettings.whatsappFoodProductCountryCode,
      whatsapp_intro_en: normalizedSettings.whatsappIntroEn,
      whatsapp_intro_fr: normalizedSettings.whatsappIntroFr,
      enable_whatsapp_orders: normalizedSettings.enableWhatsappOrders,
      default_currency: 'USD',
      carousel_autoplay: normalizedSettings.carouselAutoplay,
      carousel_interval_ms: normalizedSettings.carouselIntervalMs,
    };

    const { data: saved, error } = existing?.id
      ? await supabase
          .from('store_settings')
          .update(payload)
          .eq('id', existing.id)
          .select('id')
          .maybeSingle()
      : await supabase
          .from('store_settings')
          .insert(payload)
          .select('id')
          .maybeSingle();

    if (error) throw new Error(error.message);
    if (!saved) {
      throw new Error(
        'Store settings were not saved. Verify that the signed-in account has admin or staff access.'
      );
    }

    return normalizedSettings;
  },
};
