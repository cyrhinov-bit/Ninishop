import type { CustomerInfo } from '../types/order';

export type SavedCustomerProfile = Required<
  Pick<
    CustomerInfo,
    | 'firstName'
    | 'lastName'
    | 'phone'
    | 'email'
    | 'addressLine1'
    | 'addressLine2'
    | 'city'
    | 'state'
    | 'zipCode'
    | 'country'
  >
>;

const CUSTOMER_PROFILE_STORAGE_KEY = 'acote_saved_customer_profile_v1';

interface SavedCustomerProfileResult {
  profile: SavedCustomerProfile | null;
  hasError: boolean;
}

function isSavedCustomerProfile(value: unknown): value is SavedCustomerProfile {
  if (typeof value !== 'object' || value === null) return false;

  const profile = value as Record<string, unknown>;
  return [
    'firstName',
    'lastName',
    'phone',
    'email',
    'addressLine1',
    'addressLine2',
    'city',
    'state',
    'zipCode',
    'country',
  ].every((field) => typeof profile[field] === 'string');
}

export function readSavedCustomerProfile(): SavedCustomerProfileResult {
  try {
    const savedProfile = localStorage.getItem(CUSTOMER_PROFILE_STORAGE_KEY);
    if (!savedProfile) return { profile: null, hasError: false };

    const parsed: unknown = JSON.parse(savedProfile);
    if (!isSavedCustomerProfile(parsed)) {
      console.error('Saved customer profile has an invalid format.');
      return { profile: null, hasError: true };
    }

    return { profile: parsed, hasError: false };
  } catch (error) {
    console.error('Unable to load saved customer profile.', error);
    return { profile: null, hasError: true };
  }
}

export function saveCustomerProfile(customer: CustomerInfo): SavedCustomerProfile {
  const profile: SavedCustomerProfile = {
    firstName: customer.firstName,
    lastName: customer.lastName,
    phone: customer.phone,
    email: customer.email ?? '',
    addressLine1: customer.addressLine1,
    addressLine2: customer.addressLine2 ?? '',
    city: customer.city,
    state: customer.state,
    zipCode: customer.zipCode,
    country: customer.country,
  };

  localStorage.setItem(CUSTOMER_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  return profile;
}

export function clearSavedCustomerProfile(): void {
  localStorage.removeItem(CUSTOMER_PROFILE_STORAGE_KEY);
}
