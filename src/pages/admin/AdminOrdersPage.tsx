import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Search,
  Clock,
  CheckCircle,
  Truck,
  ArrowUpRight,
  Package,
  Calendar
} from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { orderService } from '../../services/orderService';
import { Order, OrderStatus } from '../../types/order';
import { formatCurrency } from '../../utils/currency';

export const AdminOrdersPage: React.FC = () => {
  const { i18n } = useTranslation();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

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

  const filteredOrders = orders.filter((o) => {
    const matchesSearch =
      o.order_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.customer_phone.includes(searchTerm) ||
      (o.customer_email && o.customer_email.toLowerCase().includes(searchTerm.toLowerCase()));

    if (statusFilter === 'all') return matchesSearch;
    return matchesSearch && o.status === statusFilter;
  });

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'pending_confirmation':
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 flex items-center space-x-1">
            <Clock className="w-3 h-3" />
            <span>{isFrench ? 'À confirmer' : 'Pending Confirmation'}</span>
          </span>
        );
      case 'confirmed':
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 flex items-center space-x-1">
            <CheckCircle className="w-3 h-3" />
            <span>{isFrench ? 'Confirmée' : 'Confirmed'}</span>
          </span>
        );
      case 'processing':
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800">
            {isFrench ? 'En traitement' : 'Processing'}
          </span>
        );
      case 'shipped':
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 flex items-center space-x-1">
            <Truck className="w-3 h-3" />
            <span>{isFrench ? 'Expédiée' : 'Shipped'}</span>
          </span>
        );
      case 'delivered':
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-200 text-emerald-900">
            {isFrench ? 'Livrée' : 'Delivered'}
          </span>
        );
      case 'cancelled':
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
            {isFrench ? 'Annulée' : 'Cancelled'}
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <AdminLayout
      title={isFrench ? 'Gestion des Commandes' : 'Orders Management'}
      subtitle={isFrench ? 'Suivez, confirmez et expédiez les commandes transmises via WhatsApp' : 'Track, confirm, and fulfill orders received via WhatsApp'}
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

          <div className="flex items-center space-x-2 w-full sm:w-auto">
            <span className="text-xs font-semibold text-slate-500">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 focus:outline-none"
            >
              <option value="all">{isFrench ? 'Tous les statuts' : 'All Statuses'}</option>
              <option value="pending_confirmation">{isFrench ? 'À confirmer' : 'Pending Confirmation'}</option>
              <option value="confirmed">{isFrench ? 'Confirmées' : 'Confirmed'}</option>
              <option value="processing">{isFrench ? 'En traitement' : 'Processing'}</option>
              <option value="shipped">{isFrench ? 'Expédiées' : 'Shipped'}</option>
              <option value="delivered">{isFrench ? 'Livrées' : 'Delivered'}</option>
              <option value="cancelled">{isFrench ? 'Annulées' : 'Cancelled'}</option>
            </select>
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
                  <th className="py-3.5 px-6">{isFrench ? 'Total Estimé' : 'Estimated Total'}</th>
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
                        {getStatusBadge(order.status)}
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
