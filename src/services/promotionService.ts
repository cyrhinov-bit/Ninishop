import { supabase } from './supabaseClient';

export interface Promotion {
  id: string;
  code: string;
  discount_type: 'percentage' | 'fixed_amount';
  discount_value: number; // e.g. 10 for 10%, or 1500 for $15.00
  min_order_cents: number;
  is_active: boolean;
  usage_count: number;
  start_at?: string | null;
  end_at?: string | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const isCurrentlyValid = (promo: Promotion): boolean => {
  const now = Date.now();
  if (promo.start_at && new Date(promo.start_at).getTime() > now) return false;
  if (promo.end_at && new Date(promo.end_at).getTime() < now) return false;
  return true;
};

export const promotionService = {
  async getAllPromotions(): Promise<Promotion[]> {
    const { data, error } = await supabase
      .from('promotions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Unable to load promotions', error.message);
      return [];
    }

    return (data ?? []) as Promotion[];
  },

  async validatePromoCode(
    code: string,
    subtotalCents: number
  ): Promise<{ valid: boolean; discountCents: number; message?: string }> {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      return { valid: false, discountCents: 0, message: 'Please enter a coupon code.' };
    }

    const { data, error } = await supabase
      .from('promotions')
      .select('*')
      .ilike('code', cleanCode)
      .maybeSingle();

    if (error || !data) {
      return { valid: false, discountCents: 0, message: 'Invalid or inactive promotional code.' };
    }

    const promo = data as Promotion;

    if (!promo.is_active) {
      return { valid: false, discountCents: 0, message: 'Invalid or inactive promotional code.' };
    }

    if (!isCurrentlyValid(promo)) {
      return { valid: false, discountCents: 0, message: 'This promotional code is not currently valid.' };
    }

    if (promo.min_order_cents && subtotalCents < promo.min_order_cents) {
      const minDollars = (promo.min_order_cents / 100).toFixed(2);
      return {
        valid: false,
        discountCents: 0,
        message: `This promo requires a minimum order of $${minDollars}.`,
      };
    }

    let discountCents = 0;
    if (promo.discount_type === 'percentage') {
      discountCents = Math.round((subtotalCents * promo.discount_value) / 100);
    } else {
      discountCents = Math.min(subtotalCents, promo.discount_value);
    }

    return { valid: true, discountCents };
  },

  async savePromotion(promotion: Partial<Promotion>): Promise<Promotion> {
    const normalized = {
      code: (promotion.code || 'SALE').toUpperCase().trim(),
      discount_type: promotion.discount_type || 'percentage',
      discount_value: promotion.discount_value ?? 10,
      min_order_cents: promotion.min_order_cents ?? 0,
      is_active: promotion.is_active ?? true,
      start_at: promotion.start_at ?? null,
      end_at: promotion.end_at ?? null,
    };

    const isExisting = Boolean(promotion.id && UUID_RE.test(promotion.id));

    if (isExisting) {
      const { data, error } = await supabase
        .from('promotions')
        .update(normalized)
        .eq('id', promotion.id)
        .select('*')
        .single();

      if (error) throw new Error(error.message);
      return data as Promotion;
    }

    const { data, error } = await supabase
      .from('promotions')
      .insert(normalized)
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return data as Promotion;
  },

  async toggleActive(id: string, isActive: boolean): Promise<boolean> {
    const { error } = await supabase.from('promotions').update({ is_active: isActive }).eq('id', id);
    if (error) throw new Error(error.message);
    return true;
  },

  async deletePromotion(id: string): Promise<boolean> {
    const { error } = await supabase.from('promotions').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
  },
};
