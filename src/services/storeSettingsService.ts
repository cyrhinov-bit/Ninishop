import { supabase } from './supabaseClient';

export interface StoreSettings {
  storeName: string;
  defaultCurrency: string;
  carouselAutoplay: boolean;
  carouselIntervalMs: number;
}

/**
 * Public-store fallback values used while the store_settings row is loading.
 */
const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'NiniShop',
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
      defaultCurrency: data.default_currency,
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
      default_currency: 'USD',
      carousel_autoplay: settings.carouselAutoplay,
      carousel_interval_ms: settings.carouselIntervalMs,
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

    return settings;
  },
};
