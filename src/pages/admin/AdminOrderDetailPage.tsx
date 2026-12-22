import React, { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Check,
  CreditCard,
  Download,
  ExternalLink,
  History,
  Loader2,
  Mail,
  MapPin,
  Package,
  Phone,
  RotateCcw,
  Save,
  Truck,
  Undo2,
} from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { orderService } from '../../services/orderService';
import { adminShippingService } from '../../services/adminShippingService';
import { Order, OrderLogistics, OrderStatus } from '../../types/order';
import { formatCurrency } from '../../utils/currency';
import {
  orderStatusClass,
  orderStatusLabel,
  paymentStatusClass,
  paymentStatusLabel,
  shipmentStatusClass,
  shipmentStatusLabel,
  shippingStatusClass,
  shippingStatusLabel,
} from '../../components/account/orderStatus';

const Badge: React.FC<{ className: string; children: React.ReactNode }> = ({ className, children }) => (
  <span className={`px-2.5 py-1 rounded-full text-[11px] font-black border ${className}`}>{children}</span>
);

const cardClass = 'bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4';
const cardTitleClass =
  'text-sm font-black uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-3 flex items-center space-x-2';

export const AdminOrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');
  const fr = (frText: string, enText: string) => (isFrench ? frText : enText);

  const [order, setOrder] = useState<Order | null>(null);
  const [logistics, setLogistics] = useState<OrderLogistics | null>(null);
  const [loading, setLoading] = useState(true);

  const [newStatus, setNewStatus] = useState<OrderStatus>('confirmed');
  const [carrier, setCarrier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    const found = await orderService.getOrderById(id);
    setOrder(found);
    if (found) {
      setNewStatus(found.status);
      setCarrier(found.tracking_carrier || '');
      setTrackingNumber(found.tracking_number || '');
      setLogistics(await orderService.getOrderLogistics(found.id));
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    load()
      .catch((err) => console.error('Error loading order', err))
      .finally(() => setLoading(false));
  }, [load]);

  if (loading) {
    return (
      <AdminLayout title={fr('Détail de la commande', 'Order Details')}>
        <div className="py-20 text-center text-slate-400">{fr('Chargement…', 'Loading order details...')}</div>
      </AdminLayout>
    );
  }

  if (!order) {
    return (
      <AdminLayout title={fr('Commande introuvable', 'Order Not Found')}>
        <div className="py-20 text-center">
          <Link to="/admin/orders" className="text-orange-600 font-bold underline">
            {fr('Retour aux commandes', 'Return to Orders List')}
          </Link>
        </div>
      </AdminLayout>
    );
  }

  const payment = logistics?.payments.find((p) => ['paid', 'partially_refunded', 'refunded'].includes(p.status)) ?? logistics?.payments[0];
  const shipment = logistics?.shipment ?? null;
  const refundable = payment && ['paid', 'partially_refunded'].includes(payment.status)
    ? payment.amount_cents - payment.refunded_cents
    : 0;

  const runAction = async (name: string, confirmText: string | null, run: () => Promise<string>) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusyAction(name);
    setActionMessage(null);
    try {
      const text = await run();
      setActionMessage({ tone: 'success', text });
      await load();
    } catch (err) {
      setActionMessage({ tone: 'error', text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRetryLabel = () =>
    runAction('retry', fr('Acheter l’étiquette maintenant ?', 'Buy the label now?'), async () => {
      const outcome = await adminShippingService.retryLabel(order.id);
      if (outcome.status === 'purchased') return fr(`Étiquette achetée : ${outcome.trackingNumber}`, `Label purchased: ${outcome.trackingNumber}`);
      if (outcome.status === 'skipped') return fr('Aucun achat : étiquette déjà achetée ou commande non payée.', 'Nothing bought: label already exists or order not paid.');
      throw new Error(outcome.reason ?? outcome.status);
    });

  const handleMarkNotPurchased = () =>
    runAction(
      'reset',
      fr(
        'Confirmez-vous avoir vérifié sur le tableau de bord Shippo qu’AUCUNE étiquette n’a été achetée pour cette commande ?',
        'Do you confirm you checked the Shippo dashboard and NO label was bought for this order?'
      ),
      async () => {
        await adminShippingService.markLabelNotPurchased(order.id);
        return fr('Expédition réinitialisée : vous pouvez relancer l’achat.', 'Shipment reset: you can retry the purchase.');
      }
    );

  const handleVoid = () =>
    runAction(
      'void',
      fr(
        'Annuler cette étiquette ? Le transporteur peut refuser si le colis a déjà été pris en charge.',
        'Cancel this label? The carrier may refuse if the package was already scanned.'
      ),
      async () => {
        const res = await adminShippingService.voidLabel(order.id);
        return fr(`Annulation demandée (statut Shippo : ${res.refundStatus}).`, `Cancellation requested (Shippo status: ${res.refundStatus}).`);
      }
    );

  const handleRefund = (e: React.FormEvent) => {
    e.preventDefault();
    const cents = refundAmount.trim() ? Math.round(parseFloat(refundAmount) * 100) : null;
    if (cents !== null && (!Number.isFinite(cents) || cents <= 0 || cents > refundable)) {
      setActionMessage({ tone: 'error', text: fr(`Montant invalide (max ${formatCurrency(refundable)}).`, `Invalid amount (max ${formatCurrency(refundable)}).`) });
      return;
    }
    const amountLabel = formatCurrency(cents ?? refundable);
    runAction(
      'refund',
      fr(`Rembourser ${amountLabel} au client via Stripe ? Cette action est définitive.`, `Refund ${amountLabel} to the customer via Stripe? This cannot be undone.`),
      async () => {
        await adminShippingService.refund(order.id, cents, refundReason);
        setRefundAmount('');
        setRefundReason('');
        return fr(`Remboursement de ${amountLabel} effectué.`, `Refund of ${amountLabel} issued.`);
      }
    );
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStatus(true);
    setStatusError(null);
    try {
      await orderService.updateOrderStatus(order.id, newStatus, carrier, trackingNumber);
      await load();
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2000);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to update the order status.');
    } finally {
      setSavingStatus(false);
    }
  };

  const margin = shipment?.cost_cents != null && shipment.charged_cents != null ? shipment.charged_cents - shipment.cost_cents : null;
  const canRetry =
    order.payment_status === 'paid' &&
    order.status !== 'cancelled' &&
    (!shipment || ['failed', 'voided'].includes(shipment.status));

  return (
    <AdminLayout
      title={`${fr('Commande', 'Order')} ${order.order_number}`}
      subtitle={new Date(order.created_at).toLocaleString(isFrench ? 'fr-FR' : 'en-US')}
      actionButton={
        <Link
          to="/admin/orders"
          className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{fr('Retour aux commandes', 'Back to Orders')}</span>
        </Link>
      }
    >
      <div className="max-w-6xl space-y-8">
        {/* Status banner */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={orderStatusClass(order.status)}>{orderStatusLabel(order.status, isFrench)}</Badge>
            <Badge className={paymentStatusClass(order.payment_status)}>{paymentStatusLabel(order.payment_status, isFrench)}</Badge>
            <Badge className={shippingStatusClass(order.shipping_status)}>{shippingStatusLabel(order.shipping_status, isFrench)}</Badge>
            {order.order_type && (
              <Badge className="bg-amber-50 text-amber-800 border-amber-200">
                {order.order_type === 'dish' ? fr('Cuisine', 'Dishes') : fr('Marché africain', 'African Market')}
              </Badge>
            )}
          </div>
          {order.customer_email && (
            <a
              href={`mailto:${order.customer_email}?subject=${encodeURIComponent(`${fr('Commande', 'Order')} ${order.order_number}`)}`}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-md transition"
            >
              <Mail className="w-4 h-4" />
              <span>{fr('Écrire au client', 'Email the customer')}</span>
            </a>
          )}
        </div>

        {(order.shipping_status === 'action_required' || order.shipping_status === 'needs_review') && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2" role="alert">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {order.shipping_status === 'needs_review'
                ? fr(
                    'Le résultat de l’achat de l’étiquette est inconnu (Shippo n’a pas répondu). Vérifiez sur le tableau de bord Shippo avant toute nouvelle tentative, pour ne pas payer deux étiquettes.',
                    'The label purchase outcome is unknown (Shippo did not answer). Check the Shippo dashboard before retrying, to avoid paying for two labels.'
                  )
                : fr(
                    'La commande est payée mais l’étiquette n’a pas pu être achetée. Consultez l’erreur ci-dessous puis relancez.',
                    'The order is paid but the label could not be bought. See the error below, then retry.'
                  )}
            </span>
          </div>
        )}

        {actionMessage && (
          <div
            className={`p-4 rounded-2xl text-xs font-semibold border ${
              actionMessage.tone === 'error' ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
            role="status"
          >
            {actionMessage.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            {/* Items & amounts */}
            <div className={cardClass}>
              <h3 className={cardTitleClass}>
                <Package className="w-4 h-4 text-orange-600" />
                <span>{fr('Articles commandés', 'Ordered items')}</span>
              </h3>
              <div className="divide-y divide-slate-100">
                {order.items.map((item) => (
                  <div key={item.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center space-x-3 min-w-0">
                      {item.image_url_snapshot && (
                        <img src={item.image_url_snapshot} alt={item.product_name_snapshot} className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0" />
                      )}
                      <div>
                        <span className="font-bold text-slate-900 text-xs block truncate">{item.product_name_snapshot}</span>
                        {item.variant_name_snapshot && <span className="text-[11px] text-slate-500 block">{item.variant_name_snapshot}</span>}
                        <span className="text-[10px] text-slate-400 font-mono">SKU: {item.sku_snapshot}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs font-black text-slate-900 block">{formatCurrency(item.total_price_cents)}</span>
                      <span className="text-[10px] text-slate-400 block">{item.quantity} × {formatCurrency(item.unit_price_cents)}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-slate-200 pt-4 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>{fr('Sous-total', 'Subtotal')}</span>
                  <span className="font-bold text-slate-900">{formatCurrency(order.subtotal_cents)}</span>
                </div>
                {order.discount_cents > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>{fr('Réduction', 'Discount')}{order.promo_code ? ` (${order.promo_code})` : ''}</span>
                    <span>-{formatCurrency(order.discount_cents)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>{fr('Livraison', 'Shipping')}{order.shipping_carrier ? ` · ${order.shipping_carrier} ${order.shipping_service ?? ''}` : ''}</span>
                  <span className="font-bold text-slate-900">{formatCurrency(order.estimated_shipping_cents)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>{fr('Taxes (Stripe Tax)', 'Tax (Stripe Tax)')}</span>
                  <span className="font-bold text-slate-900">
                    {order.payment_status === 'unpaid' ? fr('Au paiement', 'At payment') : formatCurrency(order.estimated_tax_cents)}
                  </span>
                </div>
                <div className="flex justify-between items-baseline pt-2 border-t border-slate-100">
                  <span className="font-black text-slate-900 text-sm">
                    {order.paid_at ? fr('Total payé', 'Total paid') : fr('Total hors taxes', 'Total before tax')}
                  </span>
                  <span className="text-xl font-black text-orange-600">{formatCurrency(order.estimated_total_cents)}</span>
                </div>
              </div>
            </div>

            {/* Shipment */}
            <div className={cardClass}>
              <h3 className={cardTitleClass}>
                <Truck className="w-4 h-4 text-orange-600" />
                <span>{fr('Expédition', 'Shipment')}</span>
              </h3>

              {!shipment ? (
                <p className="text-xs text-slate-500">
                  {order.payment_status === 'paid'
                    ? fr('Aucune étiquette achetée pour l’instant.', 'No label purchased yet.')
                    : fr('L’étiquette sera achetée automatiquement après confirmation du paiement.', 'The label will be bought automatically once payment is confirmed.')}
                </p>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className={shipmentStatusClass(shipment.status)}>{shipmentStatusLabel(shipment.status, isFrench)}</Badge>
                    {shipment.carrier && (
                      <span className="font-bold text-slate-800 uppercase">
                        {shipment.carrier} · {shipment.service_name}
                      </span>
                    )}
                  </div>
                  {shipment.tracking_number && (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono font-bold text-slate-900">{shipment.tracking_number}</span>
                      {shipment.tracking_url && (
                        <a href={shipment.tracking_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-orange-600 hover:underline">
                          <ExternalLink className="w-3.5 h-3.5" />
                          {fr('Suivi transporteur', 'Carrier tracking')}
                        </a>
                      )}
                      {shipment.label_url && shipment.status !== 'voided' && (
                        <a href={shipment.label_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-slate-700 hover:underline">
                          <Download className="w-3.5 h-3.5" />
                          {fr('Télécharger l’étiquette', 'Download label')}
                        </a>
                      )}
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-slate-400">{fr('Facturé au client', 'Charged to customer')}</span>
                      <span className="font-black text-slate-900">{shipment.charged_cents != null ? formatCurrency(shipment.charged_cents) : '—'}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-slate-400">{fr('Coût étiquette', 'Label cost')}</span>
                      <span className="font-black text-slate-900">{shipment.cost_cents != null ? formatCurrency(shipment.cost_cents) : '—'}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-slate-400">{fr('Différence', 'Difference')}</span>
                      <span className={`font-black ${margin == null ? 'text-slate-900' : margin < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {margin != null ? formatCurrency(margin) : '—'}
                      </span>
                    </div>
                  </div>
                  {shipment.last_error && (
                    <p className="p-3 rounded-xl bg-rose-50 border border-rose-100 text-rose-700 font-mono text-[11px] break-words">{shipment.last_error}</p>
                  )}
                  <p className="text-[11px] text-slate-400">
                    {fr('Tentatives', 'Attempts')}: {shipment.attempts}
                    {shipment.purchased_at && ` · ${fr('Achetée le', 'Bought')} ${new Date(shipment.purchased_at).toLocaleString(isFrench ? 'fr-FR' : 'en-US')}`}
                    {shipment.shipped_at && ` · ${fr('Expédiée le', 'Shipped')} ${new Date(shipment.shipped_at).toLocaleDateString(isFrench ? 'fr-FR' : 'en-US')}`}
                    {shipment.delivered_at && ` · ${fr('Livrée le', 'Delivered')} ${new Date(shipment.delivered_at).toLocaleDateString(isFrench ? 'fr-FR' : 'en-US')}`}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {canRetry && (
                  <button type="button" onClick={handleRetryLabel} disabled={busyAction !== null} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs disabled:opacity-50">
                    {busyAction === 'retry' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                    {shipment ? fr('Relancer l’achat de l’étiquette', 'Retry label purchase') : fr('Acheter l’étiquette', 'Buy label')}
                  </button>
                )}
                {shipment?.status === 'needs_review' && (
                  <button type="button" onClick={handleMarkNotPurchased} disabled={busyAction !== null} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs disabled:opacity-50">
                    {busyAction === 'reset' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                    {fr('Vérifié : aucune étiquette achetée', 'Checked: no label was bought')}
                  </button>
                )}
                {shipment && ['label_created', 'pre_transit'].includes(shipment.status) && (
                  <button type="button" onClick={handleVoid} disabled={busyAction !== null} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 font-bold text-xs disabled:opacity-50">
                    {busyAction === 'void' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Ban className="w-3.5 h-3.5" />}
                    {fr('Annuler l’étiquette', 'Void label')}
                  </button>
                )}
              </div>

              {shipment?.events && shipment.events.length > 0 && (
                <div className="pt-3 border-t border-slate-100">
                  <span className="block text-[10px] uppercase font-black text-slate-400 mb-2">{fr('Événements de suivi', 'Tracking events')}</span>
                  <ol className="space-y-2">
                    {shipment.events.map((event) => (
                      <li key={event.id} className="flex gap-3 text-xs">
                        <span className="w-2 h-2 rounded-full bg-orange-500 mt-1.5 shrink-0" />
                        <div>
                          <p className="font-bold text-slate-800">{event.description || event.status}</p>
                          <p className="text-[11px] text-slate-500">
                            {event.event_date ? new Date(event.event_date).toLocaleString(isFrench ? 'fr-FR' : 'en-US') : ''}
                            {event.location ? ` · ${event.location}` : ''}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>

            {/* Manual status (exceptional cases) */}
            <form onSubmit={handleUpdateStatus} className={cardClass}>
              <h3 className={cardTitleClass}>
                <Save className="w-4 h-4 text-orange-600" />
                <span>{fr('Statut manuel', 'Manual status')}</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                {fr(
                  'Les statuts sont mis à jour automatiquement par Stripe et Shippo. N’utilisez ce formulaire que pour un cas exceptionnel (ex. annulation, livraison confirmée hors suivi). Annuler une commande remet le stock mais ne rembourse pas : utilisez le remboursement ci-contre.',
                  'Statuses are updated automatically by Stripe and Shippo. Only use this form for exceptional cases (e.g. cancellation, delivery confirmed outside tracking). Cancelling restores stock but does not refund: use the refund panel.'
                )}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="admin-status" className="block text-xs font-bold text-slate-700 mb-1">{fr('Statut', 'Status')}</label>
                  <select id="admin-status" value={newStatus} onChange={(e) => setNewStatus(e.target.value as OrderStatus)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white">
                    {(['confirmed', 'processing', 'shipped', 'delivered', 'cancelled'] as OrderStatus[]).map((s) => (
                      <option key={s} value={s}>{orderStatusLabel(s, isFrench)}</option>
                    ))}
                    {!['confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].includes(order.status) && (
                      <option value={order.status} disabled>{orderStatusLabel(order.status, isFrench)}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label htmlFor="admin-carrier" className="block text-xs font-bold text-slate-700 mb-1">{fr('Transporteur', 'Carrier')}</label>
                  <input id="admin-carrier" type="text" value={carrier} onChange={(e) => setCarrier(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium" />
                </div>
                <div>
                  <label htmlFor="admin-tracking" className="block text-xs font-bold text-slate-700 mb-1">{fr('N° de suivi', 'Tracking number')}</label>
                  <input id="admin-tracking" type="text" value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-medium" />
                </div>
              </div>
              {statusError && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">{statusError}</div>}
              <div className="flex justify-end">
                <button type="submit" disabled={savingStatus || newStatus === order.status} className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition shadow-sm disabled:opacity-50">
                  {savedSuccess ? <Check className="w-4 h-4 text-emerald-400" /> : <Save className="w-4 h-4" />}
                  <span>{savedSuccess ? fr('Enregistré', 'Saved!') : savingStatus ? fr('Mise à jour…', 'Updating...') : fr('Mettre à jour', 'Update status')}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Right column */}
          <div className="space-y-6">
            {/* Payment */}
            <div className={cardClass}>
              <h3 className={cardTitleClass}>
                <CreditCard className="w-4 h-4 text-orange-600" />
                <span>{fr('Paiement', 'Payment')}</span>
              </h3>
              {!payment ? (
                <p className="text-xs text-slate-500">{fr('Aucun paiement Stripe pour cette commande.', 'No Stripe payment for this order.')}</p>
              ) : (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between"><span className="text-slate-500">{fr('Statut', 'Status')}</span><Badge className={paymentStatusClass(payment.status)}>{paymentStatusLabel(payment.status, isFrench)}</Badge></div>
                  <div className="flex justify-between"><span className="text-slate-500">{fr('Montant', 'Amount')}</span><span className="font-black text-slate-900">{formatCurrency(payment.amount_cents)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">{fr('Dont taxes', 'Incl. tax')}</span><span className="font-bold text-slate-900">{formatCurrency(payment.tax_cents)}</span></div>
                  {payment.refunded_cents > 0 && (
                    <div className="flex justify-between"><span className="text-slate-500">{fr('Remboursé', 'Refunded')}</span><span className="font-bold text-violet-700">-{formatCurrency(payment.refunded_cents)}</span></div>
                  )}
                  {payment.payment_method_type && (
                    <div className="flex justify-between"><span className="text-slate-500">{fr('Moyen', 'Method')}</span><span className="font-bold text-slate-900 capitalize">{payment.payment_method_type}</span></div>
                  )}
                  {payment.paid_at && (
                    <div className="flex justify-between"><span className="text-slate-500">{fr('Payé le', 'Paid on')}</span><span className="text-slate-900">{new Date(payment.paid_at).toLocaleString(isFrench ? 'fr-FR' : 'en-US')}</span></div>
                  )}
                  {payment.stripe_payment_intent_id && (
                    <p className="text-[10px] text-slate-400 font-mono break-all pt-1">Stripe: {payment.stripe_payment_intent_id}</p>
                  )}
                  {payment.refunds && payment.refunds.length > 0 && (
                    <ul className="pt-2 border-t border-slate-100 space-y-1">
                      {payment.refunds.map((r) => (
                        <li key={r.id} className="flex justify-between text-[11px] text-slate-600">
                          <span>{new Date(r.created_at).toLocaleDateString(isFrench ? 'fr-FR' : 'en-US')} {r.reason ? `· ${r.reason}` : ''}</span>
                          <span className="font-bold">-{formatCurrency(r.amount_cents)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {refundable > 0 && (
                <form onSubmit={handleRefund} className="pt-3 border-t border-slate-100 space-y-2">
                  <span className="block text-[10px] uppercase font-black text-slate-400">{fr('Rembourser via Stripe', 'Refund via Stripe')}</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={(refundable / 100).toFixed(2)}
                    placeholder={`${fr('Montant (vide = tout)', 'Amount (empty = all)')} · max ${(refundable / 100).toFixed(2)}`}
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                  <input
                    type="text"
                    maxLength={300}
                    placeholder={fr('Motif (interne)', 'Reason (internal)')}
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                  <button type="submit" disabled={busyAction !== null} className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-violet-200 text-violet-700 hover:bg-violet-50 font-bold text-xs disabled:opacity-50">
                    {busyAction === 'refund' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Undo2 className="w-3.5 h-3.5" />}
                    {fr('Rembourser', 'Refund')}
                  </button>
                </form>
              )}
            </div>

            {/* Customer */}
            <div className={cardClass}>
              <h3 className={cardTitleClass}>
                <MapPin className="w-4 h-4 text-orange-600" />
                <span>{fr('Client & livraison', 'Customer & Shipping')}</span>
              </h3>
              <div className="space-y-3 text-xs">
                <span className="font-bold text-slate-900 text-sm block">{order.customer_name}</span>
                <div className="flex items-center space-x-2">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="font-mono font-semibold text-slate-800">{order.customer_phone}</span>
                </div>
                {order.customer_email && (
                  <div className="flex items-center space-x-2">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="text-slate-800 truncate">{order.customer_email}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-100 text-slate-700 leading-relaxed font-medium">
                  <div>{order.shipping_address.addressLine1}</div>
                  {order.shipping_address.addressLine2 && <div>{order.shipping_address.addressLine2}</div>}
                  <div>{order.shipping_address.city}, {order.shipping_address.state} {order.shipping_address.zipCode}</div>
                  <div className="font-bold text-slate-900">{order.shipping_address.country}</div>
                </div>
                {order.shipping_address.notes && (
                  <p className="italic text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">"{order.shipping_address.notes}"</p>
                )}
                <p className="text-[11px] text-slate-400">
                  {fr('Langue', 'Language')}: <span className="font-bold uppercase">{order.language_used}</span>
                  {order.user_id ? ` · ${fr('Compte client', 'Customer account')}` : ` · ${fr('Sans compte', 'Guest')}`}
                </p>
              </div>
            </div>

            {/* History */}
            {logistics && logistics.history.length > 0 && (
              <div className={cardClass}>
                <h3 className={cardTitleClass}>
                  <History className="w-4 h-4 text-orange-600" />
                  <span>{fr('Historique', 'History')}</span>
                </h3>
                <ol className="space-y-3">
                  {logistics.history.map((entry) => (
                    <li key={entry.id} className="text-xs">
                      <p className="font-bold text-slate-800">
                        {entry.previous_status && entry.previous_status !== entry.new_status
                          ? `${orderStatusLabel(entry.previous_status as OrderStatus, isFrench)} → `
                          : ''}
                        {orderStatusLabel(entry.new_status as OrderStatus, isFrench)}
                      </p>
                      {entry.comment && <p className="text-slate-600">{entry.comment}</p>}
                      <p className="text-[10px] text-slate-400">{new Date(entry.created_at).toLocaleString(isFrench ? 'fr-FR' : 'en-US')}</p>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
