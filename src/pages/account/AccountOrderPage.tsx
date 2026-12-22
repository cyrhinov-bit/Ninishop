import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ExternalLink, Loader2, Truck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { accountErrorMessage, accountService, CustomerTracking } from '../../services/accountService';
import { Order } from '../../types/order';
import { formatCurrency } from '../../utils/currency';
import { FormMessage } from '../../components/account/AuthCard';
import {
  orderStatusClass,
  orderStatusLabel,
  paymentStatusClass,
  paymentStatusLabel,
  shipmentStatusLabel,
} from '../../components/account/orderStatus';

export const AccountOrderPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');
  const { user } = useAuth();

  const [order, setOrder] = useState<Order | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [tracking, setTracking] = useState<CustomerTracking | null>(null);

  useEffect(() => {
    if (!user || !id) return;
    let cancelled = false;
    accountService
      .getMyOrder(user.id, id)
      .then((data) => !cancelled && setOrder(data))
      .catch((err) => !cancelled && setError(accountErrorMessage(err, isFrench)));
    accountService
      .getMyOrderTracking(id)
      .then((data) => !cancelled && setTracking(data))
      .catch(() => undefined); // Tracking is a bonus: the order still shows without it.
    return () => {
      cancelled = true;
    };
  }, [user, id, isFrench]);

  const backLink = (
    <Link to="/account" className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-orange-600">
      <ArrowLeft className="w-4 h-4" />
      {isFrench ? 'Mes commandes' : 'My orders'}
    </Link>
  );

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 w-full flex-1 space-y-4">
        {backLink}
        <FormMessage tone="error">{error}</FormMessage>
      </div>
    );
  }

  if (order === undefined) {
    return (
      <div className="flex-1 flex items-center justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-orange-600" />
      </div>
    );
  }

  if (order === null) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 w-full flex-1 space-y-4">
        {backLink}
        <p className="text-sm text-slate-600">{isFrench ? 'Commande introuvable.' : 'Order not found.'}</p>
      </div>
    );
  }

  const address = order.shipping_address;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 w-full flex-1 space-y-6">
      {backLink}

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">{order.order_number}</h1>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${orderStatusClass(order.status)}`}>
          {orderStatusLabel(order.status, isFrench)}
        </span>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${paymentStatusClass(order.payment_status)}`}>
          {paymentStatusLabel(order.payment_status, isFrench)}
        </span>
      </div>
      <p className="text-sm text-slate-500 -mt-4">
        {new Date(order.created_at).toLocaleString(isFrench ? 'fr-FR' : 'en-US', {
          dateStyle: 'long',
          timeStyle: 'short',
        })}
      </p>

      {(tracking?.tracking_number || order.tracking_number) && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-start gap-3">
            <Truck className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
            <div className="text-sm flex-1">
              <p className="font-bold text-slate-900">
                {isFrench ? 'Suivi du colis' : 'Package tracking'}
                {tracking && <span className="ml-2 text-xs font-semibold text-orange-700">{shipmentStatusLabel(tracking.status, isFrench)}</span>}
              </p>
              <p className="text-slate-600">
                {(tracking?.carrier ?? order.tracking_carrier)?.toUpperCase()}
                {tracking?.service_name ? ` ${tracking.service_name}` : ''} ·{' '}
                <span className="font-mono">{tracking?.tracking_number ?? order.tracking_number}</span>
              </p>
              {tracking?.eta && !tracking.delivered_at && (
                <p className="text-xs text-slate-500">
                  {isFrench ? 'Livraison estimée' : 'Estimated delivery'} :{' '}
                  {new Date(tracking.eta).toLocaleDateString(isFrench ? 'fr-FR' : 'en-US', { dateStyle: 'long' })}
                </p>
              )}
            </div>
            {tracking?.tracking_url && (
              <a href={tracking.tracking_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline shrink-0">
                <ExternalLink className="w-3.5 h-3.5" />
                {isFrench ? 'Site du transporteur' : 'Carrier site'}
              </a>
            )}
          </div>
          {tracking && tracking.events.length > 0 && (
            <ol className="border-l-2 border-orange-100 ml-2 pl-4 space-y-3">
              {tracking.events.map((event) => (
                <li key={event.id} className="relative text-xs">
                  <span className="absolute -left-[1.4rem] top-1 w-2.5 h-2.5 rounded-full bg-orange-500" />
                  <p className="font-bold text-slate-800">{event.description || shipmentStatusLabel(event.status, isFrench)}</p>
                  <p className="text-slate-500">
                    {event.event_date ? new Date(event.event_date).toLocaleString(isFrench ? 'fr-FR' : 'en-US') : ''}
                    {event.location ? ` · ${event.location}` : ''}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {order.items.map((item) => (
          <div key={item.id} className="flex items-center gap-4 p-4">
            {item.image_url_snapshot && (
              <img src={item.image_url_snapshot} alt="" className="w-14 h-14 rounded-xl object-cover bg-slate-100 shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-900 line-clamp-1">{item.product_name_snapshot}</p>
              {item.variant_name_snapshot && <p className="text-xs text-slate-500">{item.variant_name_snapshot}</p>}
              <p className="text-xs text-slate-500">
                {item.quantity} × {formatCurrency(item.unit_price_cents)}
              </p>
            </div>
            <span className="text-sm font-black text-slate-900">{formatCurrency(item.total_price_cents)}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 text-sm space-y-1">
          <p className="font-bold text-slate-900 mb-2">{isFrench ? 'Adresse de livraison' : 'Shipping address'}</p>
          {address && (
            <address className="not-italic text-slate-600 leading-relaxed">
              {address.firstName} {address.lastName}
              <br />
              {address.addressLine1}
              {address.addressLine2 ? `, ${address.addressLine2}` : ''}
              <br />
              {address.city}, {address.state} {address.zipCode}
            </address>
          )}
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 text-sm space-y-2">
          <div className="flex justify-between text-slate-600">
            <span>{isFrench ? 'Sous-total' : 'Subtotal'}</span>
            <span>{formatCurrency(order.subtotal_cents)}</span>
          </div>
          {order.discount_cents > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>{isFrench ? 'Réduction' : 'Discount'}</span>
              <span>−{formatCurrency(order.discount_cents)}</span>
            </div>
          )}
          <div className="flex justify-between text-slate-600">
            <span>{isFrench ? 'Livraison' : 'Shipping'}</span>
            <span>
              {formatCurrency(order.estimated_shipping_cents)}
            </span>
          </div>
          {order.estimated_tax_cents > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>{isFrench ? 'Taxes' : 'Tax'}</span>
              <span>{formatCurrency(order.estimated_tax_cents)}</span>
            </div>
          )}
          <div className="flex justify-between font-black text-slate-900 pt-2 border-t border-slate-100">
            <span>Total</span>
            <span>{formatCurrency(order.estimated_total_cents)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
