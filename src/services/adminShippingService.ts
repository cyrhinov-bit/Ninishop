import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';

export type CarrierKey = 'usps' | 'ups' | 'fedex';
export type WeightUnit = 'lb' | 'oz' | 'kg' | 'g';

export interface ShippingSettings {
  enabled_carriers: CarrierKey[];
  origin_name: string;
  origin_company: string | null;
  origin_street1: string;
  origin_street2: string | null;
  origin_city: string;
  origin_state: string;
  origin_zip: string;
  origin_country: string;
  origin_phone: string;
  origin_email: string | null;
  rate_validity_minutes: number;
  label_file_type: 'PDF' | 'PDF_4x6' | 'PNG' | 'ZPLII';
}

export interface ShippingBox {
  id?: string;
  name: string;
  length: number;
  width: number;
  height: number;
  distance_unit: 'in' | 'cm';
  max_weight: number;
  empty_weight: number;
  weight_unit: WeightUnit;
  is_active: boolean;
  display_order: number;
}

export interface ConnectionTest {
  stripeMode?: 'test' | 'live';
  shippoMode?: 'test' | 'live';
  modesMatch?: boolean;
  stripe?: { ok: boolean; error?: string };
  shippo?: { ok: boolean; error?: string; carriers?: Array<{ carrier: string; active: boolean; test: boolean | null }> };
  settings?: { ok: boolean; activeBoxes?: number; error?: string };
}

export interface PurchaseOutcome {
  status: 'purchased' | 'skipped' | 'failed' | 'needs_review';
  reason?: string;
  trackingNumber?: string;
}

async function action<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('admin-shipping', { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.json().catch(() => null);
      throw new Error(payload?.error?.message ?? error.message);
    }
    throw new Error(error.message);
  }
  return data as T;
}

const SETTINGS_COLUMNS =
  'enabled_carriers, origin_name, origin_company, origin_street1, origin_street2, origin_city, origin_state, origin_zip, origin_country, origin_phone, origin_email, rate_validity_minutes, label_file_type';

export const adminShippingService = {
  async getSettings(): Promise<ShippingSettings> {
    const { data, error } = await supabase.from('shipping_settings').select(SETTINGS_COLUMNS).eq('id', true).single();
    if (error) throw new Error(error.message);
    return data as ShippingSettings;
  },

  async saveSettings(settings: ShippingSettings): Promise<void> {
    const { error } = await supabase
      .from('shipping_settings')
      .update({
        ...settings,
        origin_company: settings.origin_company?.trim() || null,
        origin_street2: settings.origin_street2?.trim() || null,
        origin_email: settings.origin_email?.trim() || null,
        origin_state: settings.origin_state.trim().toUpperCase(),
      })
      .eq('id', true);
    if (error) throw new Error(error.message);
  },

  async listBoxes(): Promise<ShippingBox[]> {
    const { data, error } = await supabase
      .from('shipping_boxes')
      .select('id, name, length, width, height, distance_unit, max_weight, empty_weight, weight_unit, is_active, display_order')
      .order('display_order', { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []).map((b) => ({
      ...b,
      length: Number(b.length),
      width: Number(b.width),
      height: Number(b.height),
      max_weight: Number(b.max_weight),
      empty_weight: Number(b.empty_weight),
    })) as ShippingBox[];
  },

  async saveBox(box: ShippingBox): Promise<void> {
    const { id, ...row } = box;
    const { error } = id
      ? await supabase.from('shipping_boxes').update(row).eq('id', id)
      : await supabase.from('shipping_boxes').insert(row);
    if (error) throw new Error(error.message);
  },

  async deleteBox(id: string): Promise<void> {
    const { error } = await supabase.from('shipping_boxes').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  testConnection: () => action<ConnectionTest>({ action: 'test_connection' }),
  retryLabel: (orderId: string) => action<PurchaseOutcome>({ action: 'retry_label', orderId }),
  markLabelNotPurchased: (orderId: string) => action<{ ok: boolean }>({ action: 'mark_label_not_purchased', orderId }),
  voidLabel: (orderId: string) => action<{ ok: boolean; refundStatus: string }>({ action: 'void_label', orderId }),
  refund: (orderId: string, amountCents: number | null, reason: string) =>
    action<{ ok: boolean; refundId: string; refundedCents: number }>({
      action: 'refund_payment',
      orderId,
      amountCents,
      reason,
    }),
};
