import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * Production Supabase client.
 *
 * The application is backed exclusively by the Supabase project configured
 * through VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. There is no offline or
 * demo data source: a missing configuration is a deployment error.
 */
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY before starting the app.'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
