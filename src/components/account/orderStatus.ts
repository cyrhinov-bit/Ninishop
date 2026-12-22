import { OrderStatus, PaymentStatus, ShippingStatus } from '../../types/order';

type Label = { fr: string; en: string; className: string };

const AMBER = 'bg-amber-50 text-amber-700 border-amber-200';
const SKY = 'bg-sky-50 text-sky-700 border-sky-200';
const INDIGO = 'bg-indigo-50 text-indigo-700 border-indigo-200';
const VIOLET = 'bg-violet-50 text-violet-700 border-violet-200';
const EMERALD = 'bg-emerald-50 text-emerald-700 border-emerald-200';
const ROSE = 'bg-rose-50 text-rose-700 border-rose-200';
const SLATE = 'bg-slate-100 text-slate-500 border-slate-200';

const ORDER: Record<OrderStatus, Label> = {
  pending_payment: { fr: 'En attente de paiement', en: 'Awaiting payment', className: AMBER },
  pending_confirmation: { fr: 'En attente de confirmation', en: 'Awaiting confirmation', className: AMBER },
  confirmed: { fr: 'Payée', en: 'Paid', className: SKY },
  processing: { fr: 'En préparation', en: 'Processing', className: INDIGO },
  shipped: { fr: 'Expédiée', en: 'Shipped', className: VIOLET },
  delivered: { fr: 'Livrée', en: 'Delivered', className: EMERALD },
  cancelled: { fr: 'Annulée', en: 'Cancelled', className: SLATE },
};

const PAYMENT: Record<PaymentStatus, Label> = {
  unpaid: { fr: 'Non payée', en: 'Unpaid', className: SLATE },
  processing: { fr: 'Paiement en cours', en: 'Payment processing', className: AMBER },
  paid: { fr: 'Payée', en: 'Paid', className: EMERALD },
  failed: { fr: 'Paiement refusé', en: 'Payment failed', className: ROSE },
  expired: { fr: 'Paiement expiré', en: 'Payment expired', className: SLATE },
  refunded: { fr: 'Remboursée', en: 'Refunded', className: VIOLET },
  partially_refunded: { fr: 'Remboursement partiel', en: 'Partially refunded', className: VIOLET },
};

const SHIPPING: Record<ShippingStatus, Label> = {
  not_started: { fr: 'En attente d’expédition', en: 'Awaiting shipment', className: SLATE },
  purchasing: { fr: 'Création de l’étiquette', en: 'Creating label', className: AMBER },
  label_created: { fr: 'Étiquette créée', en: 'Label created', className: SKY },
  pre_transit: { fr: 'Colis préparé', en: 'Pre-transit', className: SKY },
  in_transit: { fr: 'En transit', en: 'In transit', className: INDIGO },
  out_for_delivery: { fr: 'En cours de livraison', en: 'Out for delivery', className: VIOLET },
  delivered: { fr: 'Livré', en: 'Delivered', className: EMERALD },
  exception: { fr: 'Incident de livraison', en: 'Delivery exception', className: ROSE },
  failed_delivery: { fr: 'Livraison échouée', en: 'Failed delivery', className: ROSE },
  returned: { fr: 'Retour à l’expéditeur', en: 'Return to sender', className: ROSE },
  cancelled: { fr: 'Étiquette annulée', en: 'Label cancelled', className: SLATE },
  action_required: { fr: 'Action requise', en: 'Action required', className: ROSE },
  needs_review: { fr: 'À vérifier', en: 'Needs review', className: ROSE },
};

const pick = (table: Record<string, Label>, key: string, isFrench: boolean) => {
  const entry = table[key];
  return entry ? (isFrench ? entry.fr : entry.en) : key;
};
const tone = (table: Record<string, Label>, key: string) => table[key]?.className ?? SLATE;

export const orderStatusLabel = (status: OrderStatus, isFrench: boolean) => pick(ORDER, status, isFrench);
export const orderStatusClass = (status: OrderStatus) => tone(ORDER, status);
export const paymentStatusLabel = (status: string, isFrench: boolean) => pick(PAYMENT, status, isFrench);
export const paymentStatusClass = (status: string) => tone(PAYMENT, status);
export const shippingStatusLabel = (status: string, isFrench: boolean) => pick(SHIPPING, status, isFrench);
export const shippingStatusClass = (status: string) => tone(SHIPPING, status);

/** Shipment-level statuses (shipments.status) reuse the shipping labels. */
export const shipmentStatusLabel = (status: string, isFrench: boolean) => {
  if (status === 'voided') return isFrench ? 'Étiquette annulée' : 'Label voided';
  if (status === 'failed') return isFrench ? 'Échec de l’étiquette' : 'Label failed';
  return pick(SHIPPING, status === 'purchasing' ? 'purchasing' : status, isFrench);
};
export const shipmentStatusClass = (status: string) =>
  status === 'failed' ? ROSE : status === 'voided' ? SLATE : tone(SHIPPING, status);
