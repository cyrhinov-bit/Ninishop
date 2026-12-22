// Minimal Shippo REST client limited to documented endpoints:
//   POST /addresses/      address validation
//   POST /shipments/      rates for a shipment
//   POST /transactions/   label purchase
//   POST /refunds/        label void / refund
//   GET  /tracks/{carrier}/{tracking_number}
//   GET  /carrier_accounts/
// Docs: https://docs.goshippo.com/shippoapi/public-api/
import { env } from './env.ts';

const BASE_URL = 'https://api.goshippo.com';
const TIMEOUT_MS = 25_000;

/** Shippo answered with an HTTP error: the request was not carried out. */
export class ShippoApiError extends Error {
  constructor(public status: number, public body: unknown) {
    super(`Shippo API error ${status}`);
  }
}

/** No usable answer (network error, timeout): the outcome is unknown. */
export class ShippoUnreachableError extends Error {}

async function shippoFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        Authorization: `ShippoToken ${env.shippoToken()}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(init.headers ?? {}),
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw new ShippoUnreachableError(err instanceof Error ? err.message : String(err));
  }

  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }

  if (response.status >= 500) throw new ShippoUnreachableError(`Shippo HTTP ${response.status}`);
  if (!response.ok) throw new ShippoApiError(response.status, body);
  return body as T;
}

export interface ShippoAddressInput {
  name: string;
  company?: string | null;
  street1: string;
  street2?: string | null;
  city: string;
  state: string;
  zip: string;
  country: string;
  phone?: string | null;
  email?: string | null;
}

export interface ShippoMessage {
  source?: string;
  code?: string;
  type?: string;
  text?: string;
}

export interface ShippoAddress extends ShippoAddressInput {
  object_id: string;
  is_complete?: boolean;
  validation_results?: { is_valid?: boolean; messages?: ShippoMessage[] };
}

export interface ShippoParcel {
  length: string;
  width: string;
  height: string;
  distance_unit: 'in' | 'cm';
  weight: string;
  mass_unit: 'lb' | 'oz' | 'kg' | 'g';
}

export interface ShippoRate {
  object_id: string;
  amount: string;
  currency: string;
  provider: string;
  provider_image_75?: string;
  servicelevel: { name: string; token: string };
  estimated_days?: number | null;
  duration_terms?: string | null;
  arrives_by?: string | null;
}

export interface ShippoShipment {
  object_id: string;
  status?: string;
  rates: ShippoRate[];
  messages?: ShippoMessage[];
}

export interface ShippoTransaction {
  object_id: string;
  status: 'SUCCESS' | 'ERROR' | 'QUEUED' | 'WAITING' | string;
  tracking_number?: string | null;
  tracking_url_provider?: string | null;
  label_url?: string | null;
  eta?: string | null;
  messages?: ShippoMessage[];
}

export interface ShippoTrackingStatus {
  status: string; // PRE_TRANSIT | TRANSIT | DELIVERED | RETURNED | FAILURE | UNKNOWN
  status_details?: string | null;
  status_date?: string | null;
  substatus?: { code?: string; text?: string; action_required?: boolean } | null;
  location?: { city?: string; state?: string; zip?: string; country?: string } | null;
}

export interface ShippoTrack {
  carrier: string;
  tracking_number: string;
  eta?: string | null;
  tracking_status?: ShippoTrackingStatus | null;
  tracking_history?: ShippoTrackingStatus[];
}

export const shippo = {
  validateAddress(address: ShippoAddressInput) {
    return shippoFetch<ShippoAddress>('/addresses/', {
      method: 'POST',
      body: JSON.stringify({ ...address, validate: true }),
    });
  },

  createShipment(addressFrom: ShippoAddressInput, addressTo: ShippoAddressInput, parcels: ShippoParcel[]) {
    return shippoFetch<ShippoShipment>('/shipments/', {
      method: 'POST',
      body: JSON.stringify({ address_from: addressFrom, address_to: addressTo, parcels, async: false }),
    });
  },

  purchaseLabel(rateId: string, labelFileType: string, orderNumber: string) {
    return shippoFetch<ShippoTransaction>('/transactions/', {
      method: 'POST',
      body: JSON.stringify({
        rate: rateId,
        label_file_type: labelFileType,
        async: false,
        metadata: `Order ${orderNumber}`.slice(0, 100),
      }),
    });
  },

  refundLabel(transactionId: string) {
    return shippoFetch<{ object_id: string; status: string }>('/refunds/', {
      method: 'POST',
      body: JSON.stringify({ transaction: transactionId, async: false }),
    });
  },

  getTrack(carrier: string, trackingNumber: string) {
    return shippoFetch<ShippoTrack>(
      `/tracks/${encodeURIComponent(carrier)}/${encodeURIComponent(trackingNumber)}`
    );
  },

  listCarrierAccounts() {
    return shippoFetch<{ results: Array<{ carrier: string; active: boolean; test?: boolean; account_id?: string }> }>(
      '/carrier_accounts/?results=100'
    );
  },
};

/** Carriers this store supports, as Shippo provider names map to them. */
export function carrierKey(provider: string): 'usps' | 'ups' | 'fedex' | null {
  const key = provider.trim().toLowerCase();
  return key === 'usps' || key === 'ups' || key === 'fedex' ? key : null;
}

export function messagesText(messages?: ShippoMessage[]): string {
  return (messages ?? [])
    .map((m) => m.text)
    .filter(Boolean)
    .join(' | ')
    .slice(0, 1000);
}
