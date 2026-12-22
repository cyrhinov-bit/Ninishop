import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, ArrowUpRight, Package, Calendar } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { orderService } from '../../services/orderService';
import { Order, OrderStatus, PaymentStatus, ShippingStatus } from '../../types/order';
import {
  orderStatusClass,
  orderStatusLabel,
  paymentStatusClass,
  paymentStatusLabel,
  shippingStatusClass,
  shippingStatusLabel,
} from '../../components/account/orderStatus';

const ORDER_STATUSES: OrderStatus[] = ['pending_payment', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'pending_confirmation'];
const PAYMENT_STATUSES: PaymentStatus[] = ['unpaid', 'processing', 'paid', 'failed', 'expired', 'refunded', 'partially_refunded'];
const SHIPPING_STATUSES: ShippingStatus[] = [
  'not_started', 'purchasing', 'label_created', 'pre_transit', 'in_transit', 'out_for_delivery',
  'delivered', 'exception', 'failed_delivery', 'returned', 'cancelled', 'action_required', 'needs_review',
];
import { formatCurrency } from '../../utils/currency';

export const AdminOrdersPage: React.FC = () => {
  const { i18n } = useTranslation();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [shippingFilter, setShippingFilter] = useState<string>('all');
  const [carrierFilter, setCarrierFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const isFrench = i18n.language.startsWith('fr');

  useEffect(() => {
    async function loadOrders() {
      setLoading(true);
      try {
        const data = await orderService.getAllOrders();
        setOrders(data);
      } catch (err) {
        console.error('Error fetching orders', err);
      } finally {
        setLoading(false);
      }
    }
    loadOrders();
  }, []);

  const carriers = [...new Set(orders.map((o) => o.shipping_carrier).filter((c): c is string => Boolean(c)))];

  const filteredOrders = orders.filter((o) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      o.order_number.toLowerCase().includes(term) ||
      o.customer_name.toLowerCase().includes(term) ||
      o.customer_phone.includes(searchTerm) ||
      (o.tracking_number ?? '').toLowerCase().includes(term) ||
      (o.customer_email && o.customer_email.toLowerCase().includes(term));
    if (!matchesSearch) return false;
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    if (paymentFilter !== 'all' && o.payment_status !== paymentFilter) return false;
    if (shippingFilter !== 'all' && o.shipping_status !== shippingFilter) return false;
    if (carrierFilter !== 'all' && o.shipping_carrier !== carrierFilter) return false;
    const created = new Date(o.created_at).getTime();
    if (dateFrom && created < new Date(`${dateFrom}T00:00:00`).getTime()) return false;
    if (dateTo && created > new Date(`${dateTo}T23:59:59`).getTime()) return false;
    return true;
  });

  const selectClass = 'bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 focus:outline-none';

  return (
    <AdminLayout
      title={isFrench ? 'Gestion des Commandes' : 'Orders Management'}
      subtitle={isFrench ? 'Paiements Stripe, étiquettes Shippo et suivi des colis' : 'Stripe payments, Shippo labels and package tracking'}
    >
      <div className="space-y-6">

        {/* Search and Filters */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={isFrench ? 'N° commande, client, téléphone...' : 'Search order #, customer, phone...'}
              className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-slate-50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <select aria-label={isFrench ? 'Statut' : 'Status'} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectClass}>
              <option value="all">{isFrench ? 'Tous les statuts' : 'All statuses'}</option>
              {ORDER_STATUSES.map((st) => <option key={st} value={st}>{orderStatusLabel(st, isFrench)}</option>)}
            </select>
            <select aria-label={isFrench ? 'Paiement' : 'Payment'} value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)} className={selectClass}>
              <option value="all">{isFrench ? 'Tous les paiements' : 'All payments'}</option>
              {PAYMENT_STATUSES.map((st) => <option key={st} value={st}>{paymentStatusLabel(st, isFrench)}</option>)}
            </select>
            <select aria-label={isFrench ? 'Livraison' : 'Shipping'} value={shippingFilter} onChange={(e) => setShippingFilter(e.target.value)} className={selectClass}>
              <option value="all">{isFrench ? 'Toutes les livraisons' : 'All shipping'}</option>
              {SHIPPING_STATUSES.map((st) => <option key={st} value={st}>{shippingStatusLabel(st, isFrench)}</option>)}
            </select>
            <select aria-label={isFrench ? 'Transporteur' : 'Carrier'} value={carrierFilter} onChange={(e) => setCarrierFilter(e.target.value)} className={selectClass}>
              <option value="all">{isFrench ? 'Tous transporteurs' : 'All carriers'}</option>
              {carriers.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input type="date" aria-label={isFrench ? 'Du' : 'From'} value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={selectClass} />
            <input type="date" aria-label={isFrench ? 'Au' : 'To'} value={dateTo} onChange={(e) => setDateTo(e.target.value)} className={selectClass} />
          </div>
        </div>

        {/* Orders Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-6">{isFrench ? 'Commande' : 'Order'}</th>
                  <th className="py-3.5 px-6">{isFrench ? 'Client' : 'Customer'}</th>
                  <th className="py-3.5 px-6">{isFrench ? 'Articles' : 'Items'}</th>
                  <th className="py-3.5 px-6">Total</th>
                  <th className="py-3.5 px-6">{isFrench ? 'Statut' : 'Status'}</th>
                  <th className="py-3.5 px-6">{isFrench ? 'Date' : 'Date'}</th>
                  <th className="py-3.5 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      Loading orders...
                    </td>
                  </tr>
                ) : filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      {isFrench ? 'Aucune commande trouvée' : 'No orders found matching criteria'}
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50/70 transition">

                      {/* Order Number */}
                      <td className="py-3.5 px-6 font-mono font-bold text-slate-900">
                        <span className="block">{order.order_number}</span>
                        {order.order_type && (
                          <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 font-sans text-[9px] font-black uppercase tracking-wide text-amber-800">
                            {order.order_type === 'dish'
                              ? (isFrench ? 'Cuisine' : 'Dishes')
                              : (isFrench ? 'Marché africain' : 'African Market')}
                          </span>
                        )}
                      </td>

                      {/* Customer Name & Phone */}
                      <td className="py-3.5 px-6">
                        <span className="font-bold text-slate-900 block">{order.customer_name}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{order.customer_phone}</span>
                      </td>

                      {/* Items count */}
                      <td className="py-3.5 px-6">
                        <span className="inline-flex items-center space-x-1 text-slate-600 font-semibold">
                          <Package className="w-3.5 h-3.5 text-slate-400" />
                          <span>{order.items?.length || 0} items</span>
                        </span>
                      </td>

                      {/* Price */}
                      <td className="py-3.5 px-6 font-bold text-slate-900">
                        {formatCurrency(order.estimated_total_cents)}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-6">
                        <div className="flex flex-col items-start gap-1">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${orderStatusClass(order.status)}`}>{orderStatusLabel(order.status, isFrench)}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${paymentStatusClass(order.payment_status)}`}>{paymentStatusLabel(order.payment_status, isFrench)}</span>
                          {order.shipping_status !== 'not_started' && (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${shippingStatusClass(order.shipping_status)}`}>{shippingStatusLabel(order.shipping_status, isFrench)}</span>
                          )}
                        </div>
                      </td>

                      {/* Date */}
                      <td className="py-3.5 px-6 text-slate-500 text-[11px]">
                        <div className="flex items-center space-x-1">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          <span>{new Date(order.created_at).toLocaleDateString()}</span>
                        </div>
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-6 text-right">
                        <Link
                          to={`/admin/orders/${order.id}`}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-orange-50 text-orange-700 hover:bg-orange-100 font-bold text-xs transition"
                        >
                          <span>{isFrench ? 'Gérer' : 'Manage'}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      </td>

                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </AdminLayout>
  );
};
