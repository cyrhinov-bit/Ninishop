import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  MessageCircle,
  Truck,
  MapPin,
  Phone,
  Mail,
  Check,
  Save,
  Package
} from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { orderService } from '../../services/orderService';
import { notificationService } from '../../services/notificationService';
import { Order, OrderStatus } from '../../types/order';
import { formatCurrency, cleanPhoneNumber } from '../../utils/currency';

export const AdminOrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { i18n } = useTranslation();

  const isFrench = i18n.language.startsWith('fr');

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  const [newStatus, setNewStatus] = useState<OrderStatus>('pending_confirmation');
  const [carrier, setCarrier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    async function loadOrder() {
      if (!id) return;
      setLoading(true);
      try {
        const found = await orderService.getOrderById(id);
        if (found) {
          setOrder(found);
          setNewStatus(found.status);
          setCarrier(found.tracking_carrier || '');
          setTrackingNumber(found.tracking_number || '');
        }
      } catch (err) {
        console.error('Error loading order', err);
      } finally {
        setLoading(false);
      }
    }
    loadOrder();
  }, [id]);

  if (loading) {
    return (
      <AdminLayout title="Order Details">
        <div className="py-20 text-center text-slate-400">Loading order details...</div>
      </AdminLayout>
    );
  }

  if (!order) {
    return (
      <AdminLayout title="Order Not Found">
        <div className="py-20 text-center">
          <p className="text-slate-600 mb-4">The requested order could not be located.</p>
          <Link to="/admin/orders" className="text-orange-600 font-bold underline">
            Return to Orders List
          </Link>
        </div>
      </AdminLayout>
    );
  }

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStatus(true);
    setStatusError(null);

    try {
      await orderService.updateOrderStatus(order.id, newStatus, carrier, trackingNumber);
      setOrder((prev) =>
        prev
          ? {
            ...prev,
            status: newStatus,
            tracking_carrier: carrier,
            tracking_number: trackingNumber,
          }
          : null
      );
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2000);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to update the order status.'
      );
    } finally {
      setSavingStatus(false);
    }
  };

  // Build direct WhatsApp reply to customer
  const customerPhoneClean = cleanPhoneNumber(order.customer_phone);
  const replyMessage = encodeURIComponent(
    isFrench
      ? `Bonjour ${order.shipping_address.firstName}, nous vous contactons concernant votre commande A Côté #${order.order_number}.`
      : `Hello ${order.shipping_address.firstName}, this is A Côté customer support regarding your order #${order.order_number}.`
  );
  const waContactUrl = `https://wa.me/${customerPhoneClean}?text=${replyMessage}`;

  return (
    <AdminLayout
      title={`Order ${order.order_number}`}
      subtitle={`Created on ${new Date(order.created_at).toLocaleString()}`}
      actionButton={
        <Link
          to="/admin/orders"
          className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isFrench ? 'Retour aux commandes' : 'Back to Orders'}</span>
        </Link>
      }
    >
      <div className="max-w-6xl space-y-8">

        {/* Top Action & Status Banner */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Current Status:</span>
            <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-orange-100 text-orange-800">
              {order.status.replace('_', ' ')}
            </span>
            {order.order_type && (
              <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-50 text-amber-800">
                {order.order_type === 'dish'
                  ? (isFrench ? 'Cuisine' : 'Dishes')
                  : (isFrench ? 'Marché africain' : 'African Market')}
              </span>
            )}
          </div>

          <a
            href={waContactUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{isFrench ? 'Contacter le client sur WhatsApp' : 'Chat with Customer on WhatsApp'}</span>
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* Left Column: Order Items & Financials */}
          <div className="lg:col-span-2 space-y-6">

            {/* Items Card */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-3 flex items-center space-x-2">
                <Package className="w-4 h-4 text-orange-600" />
                <span>{isFrench ? 'Articles Commandés (Instantané)' : 'Ordered Items (Snapshot)'}</span>
              </h3>

              <div className="divide-y divide-slate-100">
                {order.items.map((item) => (
                  <div key={item.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center space-x-3 min-w-0">
                      {item.image_url_snapshot && (
                        <img
                          src={item.image_url_snapshot}
                          alt={item.product_name_snapshot}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                      )}
                      <div>
                        <span className="font-bold text-slate-900 text-xs block truncate">
                          {item.product_name_snapshot}
                        </span>
                        {item.variant_name_snapshot && (
                          <span className="text-[11px] text-slate-500 block">
                            {item.variant_name_snapshot}
                          </span>
                        )}
                        <span className="text-[10px] text-slate-400 font-mono">
                          SKU: {item.sku_snapshot}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-black text-slate-900 block">
                        {formatCurrency(item.total_price_cents)}
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        {item.quantity} × {formatCurrency(item.unit_price_cents)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Financial Breakdown (Estimated, never declared as collected cash) */}
              <div className="border-t border-slate-200 pt-4 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-bold text-slate-900">{formatCurrency(order.subtotal_cents)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Shipping</span>
                  <span className="text-slate-500 italic">To be confirmed</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Taxes (US)</span>
                  <span className="text-slate-500 italic">To be confirmed</span>
                </div>
                <div className="flex justify-between items-baseline pt-2 border-t border-slate-100">
                  <span className="font-black text-slate-900 text-sm">Estimated Total</span>
                  <span className="text-xl font-black text-orange-600">
                    {formatCurrency(order.estimated_total_cents)}
                  </span>
                </div>
              </div>
            </div>

            {/* Status Update & Fulfillment Form */}
            <form onSubmit={handleUpdateStatus} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-3 flex items-center space-x-2">
                <Truck className="w-4 h-4 text-orange-600" />
                <span>{isFrench ? 'Mise à Jour du Statut & Expédition' : 'Status & Fulfillment'}</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Order Status
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as OrderStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                  >
                    <option value="pending_confirmation">Pending Confirmation</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="processing">Processing</option>
                    <option value="shipped">Shipped</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Shipping Carrier
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. USPS, UPS, FedEx"
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tracking Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 9400 1000 0000"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-medium"
                  />
                </div>
              </div>

              {statusError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {statusError}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                {trackingNumber && (
                  <a
                    href={notificationService.buildOrderShippedWhatsAppUrl(order, carrier, trackingNumber, isFrench)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-xs transition border border-emerald-200"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Send Tracking via WhatsApp</span>
                  </a>
                )}

                <button
                  type="submit"
                  disabled={savingStatus}
                  className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition shadow-sm ml-auto"
                >
                  {savedSuccess ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span>Saved!</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>{savingStatus ? 'Updating...' : 'Update Status'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>

          </div>

          {/* Right Column: Customer Info & Delivery Address */}
          <div className="space-y-6">

            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-3 flex items-center space-x-2">
                <MapPin className="w-4 h-4 text-orange-600" />
                <span>{isFrench ? 'Coordonnées & Livraison' : 'Customer & Shipping'}</span>
              </h3>

              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Recipient</span>
                  <span className="font-bold text-slate-900 text-sm">{order.customer_name}</span>
                </div>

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

                <div className="pt-2 border-t border-slate-100">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold mb-1">
                    US Delivery Address
                  </span>
                  <div className="text-slate-700 leading-relaxed font-medium">
                    <div>{order.shipping_address.addressLine1}</div>
                    {order.shipping_address.addressLine2 && <div>{order.shipping_address.addressLine2}</div>}
                    <div>
                      {order.shipping_address.city}, {order.shipping_address.state} {order.shipping_address.zipCode}
                    </div>
                    <div className="font-bold text-slate-900">{order.shipping_address.country}</div>
                  </div>
                </div>

                {order.shipping_address.notes && (
                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-slate-400 block text-[10px] uppercase font-bold mb-1">
                      Customer Note
                    </span>
                    <p className="italic text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      "{order.shipping_address.notes}"
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* WhatsApp Transmission audit */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3 text-xs">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                WhatsApp Dispatch Audit
              </span>
              <div className="flex justify-between text-slate-600">
                <span>Target WhatsApp Phone:</span>
                <span className="font-mono font-bold text-slate-900">{order.whatsapp_number_used}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Opened in WhatsApp:</span>
                <span className="font-semibold text-slate-900">
                  {order.whatsapp_opened_at ? new Date(order.whatsapp_opened_at).toLocaleTimeString() : 'Not tracked'}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Language selected:</span>
                <span className="font-bold uppercase text-slate-900">{order.language_used}</span>
              </div>
            </div>

          </div>

        </div>

      </div>
    </AdminLayout>
  );
};
