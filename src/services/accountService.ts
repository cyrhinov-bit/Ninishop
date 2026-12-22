import { supabase } from './supabaseClient';
import { Order } from '../types/order';

export interface CustomerAddress {
  id: string;
  label?: string | null;
  first_name: string;
  last_name: string;
  phone: string;
  address_line1: string;
  address_line2?: string | null;
  city: string;
  state: string;
  zip_code: string;
  country: string;
  is_default: boolean;
}

export type CustomerAddressInput = Omit<CustomerAddress, 'id'>;

const ADDRESS_COLUMNS =
  'id, label, first_name, last_name, phone, address_line1, address_line2, city, state, zip_code, country, is_default';

const cleanAddress = (address: CustomerAddressInput) => ({
  label: address.label?.trim() || null,
  first_name: address.first_name.trim(),
  last_name: address.last_name.trim(),
  phone: address.phone.trim(),
  address_line1: address.address_line1.trim(),
  address_line2: address.address_line2?.trim() || null,
  city: address.city.trim(),
  state: address.state.trim().toUpperCase(),
  zip_code: address.zip_code.trim(),
  country: address.country?.trim() || 'United States',
  is_default: address.is_default,
});

/**
 * Translates Supabase Auth / database errors into a message for shoppers.
 * Unknown errors fall back to a generic message instead of raw API text.
 */
export function accountErrorMessage(err: unknown, isFrench: boolean): string {
  const raw = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  const pick = (fr: string, en: string) => (isFrench ? fr : en);

  if (raw.includes('invalid login credentials')) {
    return pick('E-mail ou mot de passe incorrect.', 'Incorrect email or password.');
  }
  if (raw.includes('email not confirmed')) {
    return pick(
      'Confirmez d’abord votre adresse e-mail grâce au lien reçu.',
      'Please confirm your email address using the link we sent you first.'
    );
  }
  if (raw.includes('already registered') || raw.includes('already been registered')) {
    return pick(
      'Un compte existe déjà avec cet e-mail. Connectez-vous ou réinitialisez votre mot de passe.',
      'An account already exists with this email. Sign in or reset your password.'
    );
  }
  if (raw.includes('password') && (raw.includes('at least') || raw.includes('weak') || raw.includes('short'))) {
    return pick(
      'Mot de passe trop faible : utilisez au moins 8 caractères.',
      'Password too weak: use at least 8 characters.'
    );
  }
  if (raw.includes('same password') || raw.includes('different from the old')) {
    return pick(
      'Le nouveau mot de passe doit être différent de l’ancien.',
      'The new password must be different from the old one.'
    );
  }
  if (raw.includes('rate limit') || raw.includes('too many') || raw.includes('security purposes')) {
    return pick(
      'Trop de tentatives. Patientez quelques minutes avant de réessayer.',
      'Too many attempts. Please wait a few minutes and try again.'
    );
  }
  if (raw.includes('valid phone')) {
    return pick('Numéro de téléphone invalide (au moins 10 chiffres).', 'Invalid phone number (at least 10 digits).');
  }
  if (raw.includes('failed to fetch') || raw.includes('network')) {
    return pick(
      'Connexion au serveur impossible. Vérifiez votre connexion et réessayez.',
      'Unable to reach the server. Check your connection and try again.'
    );
  }
  return pick('Une erreur est survenue. Réessayez.', 'Something went wrong. Please try again.');
}

export const accountService = {
  async updateProfile(fullName: string, phone: string): Promise<void> {
    const { error } = await supabase.rpc('update_my_profile', {
      p_full_name: fullName,
      p_phone: phone,
    });
    if (error) throw new Error(error.message);
  },

  /** Deletes the signed-in account. Orders are kept, without the link to it. */
  async deleteMyAccount(): Promise<void> {
    const { error } = await supabase.rpc('delete_my_account');
    if (error) throw new Error(error.message);
    await supabase.auth.signOut();
  },

  async listAddresses(): Promise<CustomerAddress[]> {
    const { data, error } = await supabase
      .from('customer_addresses')
      .select(ADDRESS_COLUMNS)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as CustomerAddress[];
  },

  async saveAddress(userId: string, address: CustomerAddressInput, id?: string): Promise<CustomerAddress> {
    const row = cleanAddress(address);
    const query = id
      ? supabase.from('customer_addresses').update(row).eq('id', id)
      : supabase.from('customer_addresses').insert({ ...row, user_id: userId });

    const { data, error } = await query.select(ADDRESS_COLUMNS).single();
    if (error) throw new Error(error.message);
    return data as CustomerAddress;
  },

  async deleteAddress(id: string): Promise<void> {
    const { error } = await supabase.from('customer_addresses').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async setDefaultAddress(id: string): Promise<void> {
    const { error } = await supabase
      .from('customer_addresses')
      .update({ is_default: true })
      .eq('id', id);
    if (error) throw new Error(error.message);
  },

  /** Orders of the signed-in customer (RLS returns only their own). */
  async listMyOrders(userId: string): Promise<Order[]> {
    const { data, error } = await supabase
      .from('orders')
      .select('*, items:order_items(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as Order[];
  },

  async getMyOrder(userId: string, orderId: string): Promise<Order | null> {
    const { data, error } = await supabase
      .from('orders')
      .select('*, items:order_items(*)')
      .eq('user_id', userId)
      .eq('id', orderId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data as unknown as Order | null;
  },

  /** Customer-safe tracking of one of my orders (null until a label exists). */
  async getMyOrderTracking(orderId: string): Promise<CustomerTracking | null> {
    const { data, error } = await supabase.rpc('get_my_order_tracking', { p_order_id: orderId });
    if (error) throw new Error(error.message);
    return (data as CustomerTracking | null) ?? null;
  },
};

export interface CustomerTracking {
  status: string;
  carrier: string | null;
  service_name: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  eta: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  events: Array<{ id: string; status: string; description: string | null; location: string | null; event_date: string | null }>;
}
