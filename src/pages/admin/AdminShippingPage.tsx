import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ArrowUpRight, Download, ExternalLink, Search, Settings } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { orderService } from '../../services/orderService';
import { ShipmentWithOrder } from '../../types/order';
import { formatCurrency } from '../../utils/currency';
import { shipmentStatusClass, shipmentStatusLabel } from '../../components/account/orderStatus';

const SHIPMENT_STATUSES = [
  'purchasing', 'label_created', 'pre_transit', 'in_transit', 'out_for_delivery', 'delivered',
  'exception', 'failed_delivery', 'returned', 'voided', 'failed', 'needs_review',
];

/** "Shipping Management": every shipment with its label, tracking and costs. */
export const AdminShippingPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');
  const fr = (frText: string, enText: string) => (isFrench ? frText : enText);

  const [shipments, setShipments] = useState<ShipmentWithOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [carrier, setCarrier] = useState('all');
  const [status, setStatus] = useState('all');

  useEffect(() => {
    orderService
      .getAllShipments()
      .then(setShipments)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return shipments.filter((s) => {
      if (carrier !== 'all' && s.carrier !== carrier) return false;
      if (status !== 'all' && s.status !== status) return false;
      if (!term) return true;
      return (
        (s.order?.order_number ?? '').toLowerCase().includes(term) ||
        (s.order?.customer_name ?? '').toLowerCase().includes(term) ||
        (s.tracking_number ?? '').toLowerCase().includes(term)
      );
    });
  }, [shipments, search, carrier, status]);

  const totals = useMemo(() => {
    const bought = shipments.filter((s) => s.cost_cents != null && s.status !== 'voided');
    const cost = bought.reduce((sum, s) => sum + (s.cost_cents ?? 0), 0);
    const charged = bought.reduce((sum, s) => sum + (s.charged_cents ?? 0), 0);
    return { cost, charged, difference: charged - cost, attention: shipments.filter((s) => ['failed', 'needs_review', 'exception', 'failed_delivery', 'returned'].includes(s.status)).length };
  }, [shipments]);

  const selectClass = 'bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 focus:outline-none';

  return (
    <AdminLayout
      title={fr('Expéditions', 'Shipping Management')}
      subtitle={fr('Étiquettes, suivi des colis et coûts de livraison', 'Labels, package tracking and shipping costs')}
      actionButton={
        <Link to="/admin/shipping/settings" className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold">
          <Settings className="w-4 h-4" />
          {fr('Réglages', 'Settings')}
        </Link>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: fr('Frais facturés aux clients', 'Shipping charged'), value: formatCurrency(totals.charged) },
            { label: fr('Coût réel des étiquettes', 'Actual label cost'), value: formatCurrency(totals.cost) },
            {
              label: fr('Différence', 'Difference'),
              value: formatCurrency(totals.difference),
              tone: totals.difference < 0 ? 'text-rose-600' : 'text-emerald-600',
            },
            { label: fr('À traiter', 'Need attention'), value: String(totals.attention), tone: totals.attention > 0 ? 'text-rose-600' : undefined },
          ].map((card) => (
            <div key={card.label} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="block text-[10px] uppercase font-black text-slate-400">{card.label}</span>
              <span className={`text-xl font-black ${card.tone ?? 'text-slate-900'}`}>{card.value}</span>
            </div>
          ))}
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={fr('N° commande, client, suivi…', 'Order #, customer, tracking…')}
              className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-slate-50"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select aria-label={fr('Transporteur', 'Carrier')} value={carrier} onChange={(e) => setCarrier(e.target.value)} className={selectClass}>
              <option value="all">{fr('Tous transporteurs', 'All carriers')}</option>
              <option value="usps">USPS</option>
              <option value="ups">UPS</option>
              <option value="fedex">FedEx</option>
            </select>
            <select aria-label={fr('Statut', 'Status')} value={status} onChange={(e) => setStatus(e.target.value)} className={selectClass}>
              <option value="all">{fr('Tous les statuts', 'All statuses')}</option>
              {SHIPMENT_STATUSES.map((st) => (
                <option key={st} value={st}>{shipmentStatusLabel(st, isFrench)}</option>
              ))}
            </select>
          </div>
        </div>

        {error && <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">{error}</div>}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-5">{fr('Commande', 'Order')}</th>
                  <th className="py-3.5 px-5">{fr('Destinataire', 'Recipient')}</th>
                  <th className="py-3.5 px-5">{fr('Transporteur', 'Carrier')}</th>
                  <th className="py-3.5 px-5">{fr('Suivi', 'Tracking')}</th>
                  <th className="py-3.5 px-5">{fr('Facturé / coût', 'Charged / cost')}</th>
                  <th className="py-3.5 px-5">{fr('Statut', 'Status')}</th>
                  <th className="py-3.5 px-5">{fr('Expédiée', 'Shipped')}</th>
                  <th className="py-3.5 px-5 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {loading ? (
                  <tr><td colSpan={8} className="py-12 text-center text-slate-400">{fr('Chargement…', 'Loading…')}</td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={8} className="py-12 text-center text-slate-400">{fr('Aucune expédition', 'No shipments')}</td></tr>
                ) : (
                  filtered.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 font-mono font-bold text-slate-900">{s.order?.order_number ?? '—'}</td>
                      <td className="py-3.5 px-5">
                        <span className="font-bold text-slate-900 block">{s.order?.customer_name}</span>
                        {s.order?.shipping_address && (
                          <span className="text-[10px] text-slate-400">
                            {s.order.shipping_address.city}, {s.order.shipping_address.state} {s.order.shipping_address.zipCode}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5">
                        <span className="font-bold uppercase">{s.carrier ?? '—'}</span>
                        {s.service_name && <span className="block text-[10px] text-slate-400">{s.service_name}</span>}
                      </td>
                      <td className="py-3.5 px-5">
                        {s.tracking_number ? (
                          <div className="flex items-center gap-2">
                            <span className="font-mono">{s.tracking_number}</span>
                            {s.tracking_url && (
                              <a href={s.tracking_url} target="_blank" rel="noopener noreferrer" aria-label={fr('Suivi transporteur', 'Carrier tracking')} className="text-orange-600">
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {s.label_url && s.status !== 'voided' && (
                              <a href={s.label_url} target="_blank" rel="noopener noreferrer" aria-label={fr('Télécharger l’étiquette', 'Download label')} className="text-slate-600">
                                <Download className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        ) : s.last_error ? (
                          <span className="inline-flex items-center gap-1 text-rose-600" title={s.last_error}>
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {fr('Erreur', 'Error')}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3.5 px-5">
                        {s.charged_cents != null ? formatCurrency(s.charged_cents) : '—'}
                        <span className="text-slate-400"> / </span>
                        {s.cost_cents != null ? formatCurrency(s.cost_cents) : '—'}
                      </td>
                      <td className="py-3.5 px-5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${shipmentStatusClass(s.status)}`}>
                          {shipmentStatusLabel(s.status, isFrench)}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-[11px] text-slate-500">
                        {s.shipped_at ? new Date(s.shipped_at).toLocaleDateString(isFrench ? 'fr-FR' : 'en-US') : s.purchased_at ? new Date(s.purchased_at).toLocaleDateString(isFrench ? 'fr-FR' : 'en-US') : '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        {s.order && (
                          <Link to={`/admin/orders/${s.order.id}`} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-orange-50 text-orange-700 hover:bg-orange-100 font-bold">
                            {fr('Détail', 'Details')}
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </Link>
                        )}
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
