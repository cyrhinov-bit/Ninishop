import { useEffect, useState } from 'react';
import {
  DEFAULT_STORE_SETTINGS,
  StoreSettings,
  storeSettingsService,
} from '../services/storeSettingsService';

/**
 * Loads the public store configuration (WhatsApp number, carousel timing...)
 * from Supabase. Defaults are only used while the request is in flight.
 */
export function useStoreSettings() {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    storeSettingsService
      .getSettings()
      .then((loaded) => {
        if (!cancelled) setSettings(loaded);
      })
      .catch((err) => {
        console.error('Unable to load store settings', err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { settings, loading };
}
