import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BarChart3,
  DollarSign,
  ShoppingBag,
  Clock,
  TrendingUp,
  Package,
  RefreshCw,
} from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { orderService } from '../../services/orderService';
import { formatCurrency } from '../../utils/currency';
import { Order, OrderStatus } from '../../types/order';

const STATUS_ORDER: OrderStatus[] = [
  'pending_payment',
  'pending_confirmation',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
];

const STATUS_COLORS: Record<OrderStatus, string> = {
  pending_payment: 'bg-slate-400',
  pending_confirmation: 'bg-amber-500',
  confirmed: 'bg-sky-500',
  processing: 'bg-indigo-500',
  shipped: 'bg-violet-500',
  delivered: 'bg-emerald-500',
  cancelled: 'bg-rose-500',
};

export const AdminAnalyticsPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const data = await orderService.getAllOrders();
      setOrders(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const metrics = useMemo(() => {
    // Revenue only counts orders actually paid through Stripe.
    const valid = orders.filter(
      (o) => o && (o.payment_status === 'paid' || o.payment_status === 'partially_refunded')
    );
    const revenue = valid.reduce((sum, o) => sum + (Number(o.estimated_total_cents) || 0), 0);
    const units = valid.reduce(
      (sum, o) => sum + (o.items || []).reduce((itemSum, it) => itemSum + (Number(it.quantity) || 0), 0),
      0
    );
    const average = valid.length > 0 ? Math.round(revenue / valid.length) : 0;
    const pending = orders.filter(
      (o) => o && (o.status === 'pending_payment' || o.status === 'pending_confirmation')
    ).length;

    const byStatus = STATUS_ORDER.reduce<Record<OrderStatus, number>>((acc, status) => {
      acc[status] = orders.filter((o) => o && o.status === status).length;
      return acc;
    }, {} as Record<OrderStatus, number>);

    const productMap = new Map<string, { name: string; quantity: number; revenue: number }>();
    valid.forEach((order) => {
      (order.items || []).forEach((item) => {
        const key = item.product_id || item.sku_snapshot || item.product_name_snapshot || 'item';
        const current = productMap.get(key) || {
          name: item.product_name_snapshot || 'Product',
          quantity: 0,
          revenue: 0,
        };
        current.quantity += (Number(item.quantity) || 0);
        current.revenue += (Number(item.total_price_cents) || 0);
        productMap.set(key, current);
      });
    });

    const topProducts = Array.from(productMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Revenue over the last 6 calendar months (cancelled orders excluded).
    const months: { label: string; total: number }[] = [];
    const now = new Date();
    for (let offset = 5; offset >= 0; offset--) {
      const start = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - offset + 1, 1);
      const total = valid
        .filter((o) => {
          if (!o.created_at) return false;
          const created = new Date(o.created_at);
          return !isNaN(created.getTime()) && created >= start && created < end;
        })
        .reduce((sum, o) => sum + (Number(o.estimated_total_cents) || 0), 0);

      months.push({
        label: start.toLocaleDateString(isFrench ? 'fr-FR' : 'en-US', { month: 'short' }),
        total,
      });
    }

    const maxMonth = Math.max(...months.map((m) => m.total), 1);

    return { revenue, units, average, pending, byStatus, topProducts, months, maxMonth };
  }, [orders, isFrench]);

  const kpis = [
    {
      label: isFrench ? 'Chiffre d’affaires estimé' : 'Estimated revenue',
      value: formatCurrency(metrics.revenue),
      icon: DollarSign,
      color: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: isFrench ? 'Commandes valides' : 'Valid orders',
      value: String(orders.filter((o) => o.status !== 'cancelled').length),
      icon: ShoppingBag,
      color: 'bg-sky-50 text-sky-700',
    },
    {
      label: isFrench ? 'Panier moyen' : 'Average order value',
      value: formatCurrency(metrics.average),
      icon: TrendingUp,
      color: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: isFrench ? 'En attente de confirmation' : 'Pending confirmation',
      value: String(metrics.pending),
      icon: Clock,
      color: 'bg-amber-50 text-amber-700',
    },
  ];

  return (
    <AdminLayout
      title={isFrench ? 'Rapports & Statistiques' : 'Analytics & Reports'}
      subtitle={
        isFrench
          ? 'Ventes estimées, répartition des commandes et meilleures ventes'
          : 'Estimated sales, order distribution and best sellers'
      }
      actionButton={
        <button
          onClick={loadOrders}
          className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition"
        >
          <RefreshCw className="w-4 h-4" />
          <span>{isFrench ? 'Actualiser' : 'Refresh'}</span>
        </button>
      }
    >
      {loading ? (
        <div className="py-20 text-center text-slate-400 text-sm">Loading analytics...</div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div key={kpi.label} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${kpi.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {kpi.label}
                  </p>
                  <p className="mt-1 text-2xl font-black text-slate-900">{kpi.value}</p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex items-center space-x-2 mb-5">
                <BarChart3 className="w-5 h-5 text-orange-600" />
                <h2 className="text-sm font-black text-slate-900">
                  {isFrench ? 'Revenus des 6 derniers mois' : 'Revenue over the last 6 months'}
                </h2>
              </div>
              <div className="flex items-end justify-between gap-3 h-48">
                {metrics.months.map((month) => (
                  <div key={month.label} className="flex-1 flex flex-col items-center justify-end h-full gap-2">
                    <span className="text-[10px] font-bold text-slate-500">
                      {month.total > 0 ? formatCurrency(month.total) : '—'}
                    </span>
                    <div
                      className="w-full max-w-14 rounded-t-lg bg-orange-500/80 hover:bg-orange-600 transition"
                      style={{ height: `${Math.max(4, (month.total / metrics.maxMonth) * 100)}%` }}
                    />
                    <span className="text-[10px] font-bold uppercase text-slate-400">{month.label}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex items-center space-x-2 mb-5">
                <Package className="w-5 h-5 text-orange-600" />
                <h2 className="text-sm font-black text-slate-900">
                  {isFrench ? 'Répartition des statuts' : 'Order status distribution'}
                </h2>
              </div>
              <div className="space-y-3">
                {STATUS_ORDER.map((status) => {
                  const count = metrics.byStatus[status];
                  const percentage = orders.length > 0 ? (count / orders.length) * 100 : 0;
                  return (
                    <div key={status}>
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 mb-1">
                        <span className="capitalize">{status.replace(/_/g, ' ')}</span>
                        <span>{count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${STATUS_COLORS[status]}`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-black text-slate-900">
                {isFrench ? 'Meilleures ventes' : 'Best-selling products'}
              </h2>
              <span className="text-[11px] font-semibold text-slate-400">
                {metrics.units} {isFrench ? 'unités vendues' : 'units sold'}
              </span>
            </div>
            {metrics.topProducts.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                {isFrench ? 'Aucune vente enregistrée.' : 'No sales recorded yet.'}
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-extrabold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-6">#</th>
                    <th className="py-3 px-6">{isFrench ? 'Produit' : 'Product'}</th>
                    <th className="py-3 px-6">{isFrench ? 'Quantité' : 'Units'}</th>
                    <th className="py-3 px-6 text-right">{isFrench ? 'Revenus' : 'Revenue'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {metrics.topProducts.map((product, index) => (
                    <tr key={`${product.name}-${index}`} className="hover:bg-slate-50">
                      <td className="py-3 px-6 text-slate-400 font-bold">{index + 1}</td>
                      <td className="py-3 px-6 font-bold text-slate-900">{product.name}</td>
                      <td className="py-3 px-6">{product.quantity}</td>
                      <td className="py-3 px-6 text-right font-black text-slate-900">
                        {formatCurrency(product.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            {isFrench
              ? 'Le chiffre d’affaires ne compte que les commandes payées via Stripe (produits, livraison et taxes inclus, avant remboursements partiels).'
              : 'Revenue only counts orders paid through Stripe (products, shipping and tax included, before partial refunds).'}
          </p>
        </div>
      )}
    </AdminLayout>
  );
};
