import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ShoppingBag,
  Clock,
  CheckCircle,
  Truck,
  AlertTriangle,
  DollarSign,
  ChevronRight,
  Plus,
  ArrowUpRight
} from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { orderService } from '../../services/orderService';
import { productService } from '../../services/productService';
import { Order } from '../../types/order';
import { Product } from '../../types/product';
import { formatCurrency } from '../../utils/currency';
import { isProductLowStock, isProductOutOfStock } from '../../utils/stock';

export const AdminDashboardPage: React.FC = () => {
  const { i18n } = useTranslation();
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const isFrench = i18n.language.startsWith('fr');

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const [ordersData, productsData] = await Promise.all([
          orderService.getAllOrders(),
          productService.getAllProductsAdmin(),
        ]);
        setOrders(ordersData);
        setProducts(productsData);
      } catch (err) {
        console.error('Error loading dashboard data', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Compute real metrics
  const totalOrders = orders.length;
  const pendingOrders = orders.filter((o) => o.status === 'pending_confirmation');

  // Strict financial calculation: estimated total order value (not declared as collected payment)
  const totalEstimatedValueCents = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.estimated_total_cents, 0);

  const lowStockProducts = products.filter(isProductLowStock);
  const outOfStockProducts = products.filter(isProductOutOfStock);

  const recentOrders = orders.slice(0, 5);

  const getStatusBadge = (status: string) => {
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
            {isFrench ? 'Traitement' : 'Processing'}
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
      title={isFrench ? 'Tableau de Bord & Activité' : 'Store Dashboard'}
      subtitle={isFrench ? 'Aperçu en temps réel des commandes WhatsApp et de l’activité' : 'Real-time overview of incoming WhatsApp orders and inventory status'}
      actionButton={
        <Link
          to="/admin/products/new"
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          <span>{isFrench ? 'Ajouter un article' : 'Add Product'}</span>
        </Link>
      }
    >
      <div className="space-y-8">

        {/* KPI Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">

          {/* Card 1: Total Orders */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block">
                {isFrench ? 'Commandes Totales' : 'Total Orders'}
              </span>
              <span className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 block">
                {loading ? '...' : totalOrders}
              </span>
              <span className="text-[11px] text-slate-500 font-medium mt-1 block">
                {pendingOrders.length} {isFrench ? 'en attente de confirmation' : 'pending confirmation'}
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-orange-50 text-orange-600">
              <ShoppingBag className="w-6 h-6" />
            </div>
          </div>

          {/* Card 2: Pending Confirmation Alert */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block">
                {isFrench ? 'À Confirmer (WhatsApp)' : 'Action Required'}
              </span>
              <span className="text-2xl sm:text-3xl font-black text-amber-600 mt-1 block">
                {loading ? '...' : pendingOrders.length}
              </span>
              <span className="text-[11px] text-slate-500 font-medium mt-1 block">
                {isFrench ? 'En attente de votre validation' : 'Awaiting admin validation'}
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-amber-50 text-amber-600">
              <Clock className="w-6 h-6" />
            </div>
          </div>

          {/* Card 3: Estimated Order Value (STRICTLY REQUIRED: never declare as collected cash) */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block">
                {isFrench ? 'Valeur Estimée des Commandes' : 'Estimated Orders Value'}
              </span>
              <span className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 block">
                {loading ? '...' : formatCurrency(totalEstimatedValueCents)}
              </span>
              <span className="text-[10px] text-slate-400 font-semibold mt-1 block">
                USD ($) • {isFrench ? 'Montant estimé non encaissé' : 'Estimated non-collected'}
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-emerald-50 text-emerald-600">
              <DollarSign className="w-6 h-6" />
            </div>
          </div>

          {/* Card 4: Inventory Alerts */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block">
                {isFrench ? 'Alertes de Stock' : 'Stock Alerts'}
              </span>
              <span className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 block">
                {loading ? '...' : lowStockProducts.length + outOfStockProducts.length}
              </span>
              <span className="text-[11px] text-slate-500 font-medium mt-1 block">
                {outOfStockProducts.length} {isFrench ? 'en rupture' : 'out of stock'}
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-rose-50 text-rose-600">
              <AlertTriangle className="w-6 h-6" />
            </div>
          </div>

        </div>

        {/* Recent Orders Section */}
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-black text-slate-900 tracking-tight">
                {isFrench ? 'Commandes Récentes' : 'Recent WhatsApp Orders'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isFrench ? 'Dernières commandes enregistrées sur la boutique' : 'Latest orders submitted through WhatsApp checkout'}
              </p>
            </div>
            <Link
              to="/admin/orders"
              className="text-xs font-bold text-orange-600 hover:text-orange-700 flex items-center space-x-1"
            >
              <span>{isFrench ? 'Voir toutes les commandes' : 'View all orders'}</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-400 font-extrabold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-6">{isFrench ? 'N° Commande' : 'Order #'}</th>
                  <th className="py-3 px-6">{isFrench ? 'Client' : 'Customer'}</th>
                  <th className="py-3 px-6">{isFrench ? 'Téléphone' : 'Phone'}</th>
                  <th className="py-3 px-6">{isFrench ? 'Montant Estimé' : 'Estimated Total'}</th>
                  <th className="py-3 px-6">{isFrench ? 'Statut' : 'Status'}</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      Loading...
                    </td>
                  </tr>
                ) : recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      {isFrench ? 'Aucune commande enregistrée pour le moment' : 'No orders recorded yet'}
                    </td>
                  </tr>
                ) : (
                  recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-6 font-mono font-bold text-slate-900">
                        {order.order_number}
                      </td>
                      <td className="py-3.5 px-6 font-semibold text-slate-900">
                        {order.customer_name}
                      </td>
                      <td className="py-3.5 px-6 font-mono text-slate-500">
                        {order.customer_phone}
                      </td>
                      <td className="py-3.5 px-6 font-bold text-slate-900">
                        {formatCurrency(order.estimated_total_cents)}
                      </td>
                      <td className="py-3.5 px-6">
                        {getStatusBadge(order.status)}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <Link
                          to={`/admin/orders/${order.id}`}
                          className="inline-flex items-center space-x-1 text-xs font-bold text-orange-600 hover:text-orange-700"
                        >
                          <span>{isFrench ? 'Détail' : 'Manage'}</span>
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
