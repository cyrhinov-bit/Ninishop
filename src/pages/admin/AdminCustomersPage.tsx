import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, Phone, Mail, MapPin, ShoppingBag } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { orderService } from '../../services/orderService';
import { formatCurrency, cleanPhoneNumber } from '../../utils/currency';

interface AggregatedCustomer {
  phone: string;
  name: string;
  email?: string;
  city: string;
  state: string;
  totalOrders: number;
  totalEstimatedSpendCents: number;
  lastOrderDate: string;
}

export const AdminCustomersPage: React.FC = () => {
  const { i18n } = useTranslation();
  const [customers, setCustomers] = useState<AggregatedCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const isFrench = i18n.language.startsWith('fr');

  useEffect(() => {
    async function loadCustomers() {
      setLoading(true);
      try {
        const orders = await orderService.getAllOrders();
        const map = new Map<string, AggregatedCustomer>();

        for (const o of orders) {
          const rawPhone = o.customer_phone || (o.shipping_address as { phone?: string })?.phone || '';
          const key = cleanPhoneNumber(rawPhone) || o.id || Math.random().toString();
          const existing = map.get(key);

          const orderName = o.customer_name || `${(o.shipping_address as { firstName?: string })?.firstName || ''} ${(o.shipping_address as { lastName?: string })?.lastName || ''}`.trim() || 'Customer';
          const orderCity = (o.shipping_address as { city?: string })?.city || '—';
          const orderState = (o.shipping_address as { state?: string })?.state || '—';
          const orderEmail = o.customer_email || (o.shipping_address as { email?: string })?.email;
          const orderSpend = Number(o.estimated_total_cents) || 0;
          const orderDate = o.created_at || new Date().toISOString();

          if (existing) {
            existing.totalOrders += 1;
            existing.totalEstimatedSpendCents += orderSpend;
            if (new Date(orderDate) > new Date(existing.lastOrderDate)) {
              existing.lastOrderDate = orderDate;
              existing.name = orderName;
              existing.city = orderCity;
              existing.state = orderState;
              if (orderEmail) existing.email = orderEmail;
            }
          } else {
            map.set(key, {
              phone: rawPhone || '—',
              name: orderName,
              email: orderEmail,
              city: orderCity,
              state: orderState,
              totalOrders: 1,
              totalEstimatedSpendCents: orderSpend,
              lastOrderDate: orderDate,
            });
          }
        }

        setCustomers(Array.from(map.values()));
      } catch (err) {
        console.error('Failed to load customers', err);
      } finally {
        setLoading(false);
      }
    }
    loadCustomers();
  }, []);

  const search = searchTerm.trim().toLowerCase();
  const filteredCustomers = customers.filter((c) => {
    if (!search) return true;
    const nameMatch = (c.name || '').toLowerCase().includes(search);
    const phoneMatch = (c.phone || '').includes(search);
    const emailMatch = (c.email || '').toLowerCase().includes(search);
    const cityMatch = (c.city || '').toLowerCase().includes(search);
    const stateMatch = (c.state || '').toLowerCase().includes(search);
    return nameMatch || phoneMatch || emailMatch || cityMatch || stateMatch;
  });

  return (
    <AdminLayout
      title={isFrench ? 'Répertoire des Clients' : 'Customers Directory'}
      subtitle={isFrench ? 'Clients ayant validé des commandes sur la boutique' : 'Customers who have placed orders on the store'}
    >
      <div className="space-y-6">
        
        {/* Search */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 flex items-center justify-between shadow-sm">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={isFrench ? 'Rechercher client, téléphone...' : 'Search customer, phone, city...'}
              className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-slate-50"
            />
          </div>
          <span className="text-xs font-bold text-slate-500">
            {filteredCustomers.length} {isFrench ? 'clients répertoriés' : 'customers listed'}
          </span>
        </div>

        {/* Customers Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-6">{isFrench ? 'Client' : 'Customer'}</th>
                  <th className="py-3.5 px-6">{isFrench ? 'Contact' : 'Contact'}</th>
                  <th className="py-3.5 px-6">{isFrench ? 'Localisation' : 'Location'}</th>
                  <th className="py-3.5 px-6">{isFrench ? 'Commandes' : 'Orders Count'}</th>
                  <th className="py-3.5 px-6">{isFrench ? 'Total Estimé' : 'Estimated Spent'}</th>
                  <th className="py-3.5 px-6 text-right">Contact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      Loading customer directory...
                    </td>
                  </tr>
                ) : filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      {isFrench ? 'Aucun client enregistré' : 'No customers recorded yet'}
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((cust) => {
                    const cleanPhone = cleanPhoneNumber(cust.phone);

                    return (
                      <tr key={cleanPhone} className="hover:bg-slate-50/70 transition">
                        
                        <td className="py-3.5 px-6 font-bold text-slate-900">
                          {cust.name}
                        </td>

                        <td className="py-3.5 px-6 space-y-0.5">
                          <div className="flex items-center space-x-1 font-mono text-slate-800">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span>{cust.phone}</span>
                          </div>
                          {cust.email && (
                            <div className="flex items-center space-x-1 text-slate-500">
                              <Mail className="w-3 h-3 text-slate-400" />
                              <span className="truncate max-w-[140px]">{cust.email}</span>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-6 text-slate-600">
                          <div className="flex items-center space-x-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            <span>{cust.city}, {cust.state}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-6 font-bold text-slate-900">
                          <span className="inline-flex items-center space-x-1">
                            <ShoppingBag className="w-3 h-3 text-slate-400" />
                            <span>{cust.totalOrders} order(s)</span>
                          </span>
                        </td>

                        <td className="py-3.5 px-6 font-bold text-slate-900">
                          {formatCurrency(cust.totalEstimatedSpendCents)}
                        </td>

                        <td className="py-3.5 px-6 text-right">
                          {cust.email ? (
                            <a
                              href={`mailto:${cust.email}`}
                              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-orange-50 text-orange-700 hover:bg-orange-100 font-bold transition"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>Email</span>
                            </a>
                          ) : (
                            <a
                              href={`tel:${cust.phone}`}
                              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 font-bold transition"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>{isFrench ? 'Appeler' : 'Call'}</span>
                            </a>
                          )}
                        </td>

                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </AdminLayout>
  );
};
