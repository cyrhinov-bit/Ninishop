import { HttpError } from './http.ts';
import type { ShippoParcel } from './shippo.ts';

export type WeightUnit = 'lb' | 'oz' | 'kg' | 'g';

const TO_LB: Record<WeightUnit, number> = {
  lb: 1,
  oz: 1 / 16,
  kg: 2.2046226218,
  g: 0.0022046226218,
};

export const toPounds = (value: number, unit: WeightUnit) => value * TO_LB[unit];

export interface ShippingBox {
  id: string;
  name: string;
  length: number;
  width: number;
  height: number;
  distance_unit: 'in' | 'cm';
  max_weight: number;
  empty_weight: number;
  weight_unit: WeightUnit;
}

const MAX_PARCELS = 10;

/**
 * Packs a total product weight into the configured boxes:
 *   - the smallest box (by capacity) that holds everything, otherwise
 *   - as few copies of the largest box as needed, weight spread evenly.
 * Weights sent to Shippo include the empty box weight.
 */
export function packParcels(totalProductLb: number, boxes: ShippingBox[]): ShippoParcel[] {
  if (boxes.length === 0) {
    throw new HttpError(503, 'SHIPPING_NOT_CONFIGURED', 'No active shipping box is configured');
  }

  const sized = boxes
    .map((box) => ({
      box,
      capacityLb: toPounds(box.max_weight, box.weight_unit) - toPounds(box.empty_weight, box.weight_unit),
      emptyLb: toPounds(box.empty_weight, box.weight_unit),
    }))
    .filter((b) => b.capacityLb > 0)
    .sort((a, b) => a.capacityLb - b.capacityLb);

  const parcel = (entry: (typeof sized)[number], contentLb: number): ShippoParcel => ({
    length: String(entry.box.length),
    width: String(entry.box.width),
    height: String(entry.box.height),
    distance_unit: entry.box.distance_unit,
    // Shippo accepts decimals; keep 3 digits and never send 0.
    weight: Math.max(0.01, contentLb + entry.emptyLb).toFixed(3),
    mass_unit: 'lb',
  });

  const fitting = sized.find((entry) => entry.capacityLb >= totalProductLb);
  if (fitting) return [parcel(fitting, totalProductLb)];

  const largest = sized[sized.length - 1];
  const count = Math.ceil(totalProductLb / largest.capacityLb);
  if (count > MAX_PARCELS) {
    throw new HttpError(
      422,
      'ORDER_TOO_HEAVY',
      `The order needs ${count} parcels; the maximum is ${MAX_PARCELS}`
    );
  }
  return Array.from({ length: count }, () => parcel(largest, totalProductLb / count));
}
