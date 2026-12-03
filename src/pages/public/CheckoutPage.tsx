import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { 
  ArrowLeft, 
  MessageCircle, 
  ShieldCheck, 
  Copy, 
  Check, 
  ExternalLink, 
  AlertCircle,
  Loader2,
  PackageCheck
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { orderService } from '../../services/orderService';
import { whatsappService } from '../../services/whatsappService';
import { promotionService } from '../../services/promotionService';
import { formatCurrency, cleanPhoneNumber } from '../../utils/currency';
import {
  clearSavedCustomerProfile,
  readSavedCustomerProfile,
  saveCustomerProfile,
  SavedCustomerProfile,
} from '../../utils/customerProfile';
import { CustomerInfo, Order } from '../../types/order';

const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC'
];

const EMPTY_CUSTOMER_INFO: CustomerInfo = {
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: 'CA',
  zipCode: '',
  country: 'United States',
  notes: '',
};

export const CheckoutPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { items, subtotalCents, clearCart } = useCart();

  const isFrench = i18n.language.startsWith('fr');

  const [initialProfileResult] = useState(readSavedCustomerProfile);
  const [savedCustomerProfile, setSavedCustomerProfile] = useState<SavedCustomerProfile | null>(
    initialProfileResult.profile
  );
  const [customer, setCustomer] = useState<CustomerInfo>(() => ({
    ...EMPTY_CUSTOMER_INFO,
    ...initialProfileResult.profile,
  }));
  const [profileStorageError, setProfileStorageError] = useState<
    'load' | 'save' | 'clear' | null
  >(initialProfileResult.hasError ? 'load' : null);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Promo code state
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountCents: number } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  // Success view state
  const [createdOrders, setCreatedOrders] = useState<Array<{ order: Order; message: string }>>([]);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [copyErrorOrderId, setCopyErrorOrderId] = useState<string | null>(null);

  if (items.length === 0 && createdOrders.length === 0) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 text-center bg-white rounded-3xl border border-slate-200">
        <AlertCircle className="w-12 h-12 text-orange-600 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-slate-900 mb-2">{t('cart.empty')}</h2>
        <Link
          to="/"
          className="inline-block mt-4 px-6 py-2.5 rounded-xl bg-orange-600 text-white font-bold text-xs"
        >
          {t('cart.empty_cta')}
        </Link>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validate phone number (must contain at least 10 digits)
    const digitsOnly = cleanPhoneNumber(customer.phone);
    if (digitsOnly.length < 10) {
      setErrorMessage(
        isFrench
          ? 'Veuillez saisir un numéro de téléphone valide (au moins 10 chiffres).'
          : 'Please enter a valid phone number (at least 10 digits).'
      );
      return;
    }

    // Validate US ZIP code
    const zipRegex = /^\d{5}(-\d{4})?$/;
    if (!zipRegex.test(customer.zipCode.trim())) {
      setErrorMessage(
        isFrench
          ? 'Le code postal (ZIP) américain doit comporter 5 chiffres (ex. 90210).'
          : 'US ZIP Code must be 5 digits (e.g. 90210).'
      );
      return;
    }

    setSubmitting(true);

    try {
      // 1. Certified order creation in database
      const orders = await orderService.createOrders(
        items,
        customer,
        isFrench ? 'fr' : 'en',
        appliedPromo?.code ?? null
      );

      // 2. Generate one WhatsApp message for each section order
      const ordersWithMessages = orders.map((order) => ({
        order,
        message: whatsappService.generateOrderMessage(order, isFrench),
      }));
      setCreatedOrders(ordersWithMessages);

      try {
        setSavedCustomerProfile(saveCustomerProfile(customer));
        setProfileStorageError(null);
      } catch (storageError) {
        console.error('Unable to save customer profile locally.', storageError);
        setProfileStorageError('save');
      }

      // 3. Clear shopping cart
      clearCart();

      // Avoid opening multiple tabs automatically for a mixed cart.
      if (ordersWithMessages.length === 1) {
        const { order, message } = ordersWithMessages[0];
        const waUrl = whatsappService.buildWhatsAppUrl(order.whatsapp_number_used, message);
        try {
          window.open(waUrl, '_blank');
        } catch {
          // Handled gracefully in UI
        }
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Error creating order');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setPromoError(null);
    if (!promoInput.trim()) return;

    const res = await promotionService.validatePromoCode(promoInput, subtotalCents);
    if (res.valid) {
      setAppliedPromo({ code: promoInput.toUpperCase().trim(), discountCents: res.discountCents });
      setPromoInput('');
    } else {
      setPromoError(res.message || 'Invalid code');
    }
  };

  const finalEstimatedTotal = Math.max(0, subtotalCents - (appliedPromo?.discountCents || 0));

  const handleCopyMessage = async (orderId: string, message: string) => {
    setCopyErrorOrderId(null);
    try {
      await navigator.clipboard.writeText(message);
      setCopiedOrderId(orderId);
      setTimeout(() => setCopiedOrderId(null), 2500);
    } catch (error) {
      console.error('Unable to copy the WhatsApp message.', error);
      setCopyErrorOrderId(orderId);
    }
  };

  const handleClearSavedProfile = () => {
    try {
      clearSavedCustomerProfile();
      setSavedCustomerProfile(null);
      setProfileStorageError(null);
    } catch (storageError) {
      console.error('Unable to clear saved customer profile.', storageError);
      setProfileStorageError('clear');
    }
  };

  // SUCCESS SCREEN: When order is recorded and ready for WhatsApp sending
  if (createdOrders.length > 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 flex-1 w-full">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-xl space-y-8">
          
          {/* Header Banner */}
          <div className="text-center space-y-3">
            <div className="w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
              <PackageCheck className="w-8 h-8" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {t('checkout.success_title')}
            </h1>
            <p className="text-sm text-slate-600 max-w-lg mx-auto">
              {createdOrders.length === 1
                ? t('checkout.success_desc', { orderNumber: createdOrders[0].order.order_number })
                : isFrench
                  ? 'Votre panier contenait les deux sections. Deux commandes distinctes ont été créées et doivent être envoyées à leurs équipes respectives.'
                  : 'Your cart contained both sections. Two separate orders were created for their respective teams.'}
            </p>
            {profileStorageError === 'save' && (
              <p className="text-xs text-amber-700" role="status">
                {isFrench
                  ? 'Votre commande est enregistrée, mais les coordonnées n’ont pas pu être mémorisées sur cet appareil.'
                  : 'Your order is recorded, but your details could not be saved on this device.'}
              </p>
            )}
          </div>

          {/* Important Clarity Notice */}
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed space-y-1">
            <span className="font-bold block">
              {isFrench ? 'Étape Finale Obligatoire :' : 'Important Next Step:'}
            </span>
            <p>
              {isFrench
                ? 'L’ouverture de WhatsApp ne garantit pas l’envoi. Veuillez vérifier le message prérempli et appuyer vous-même sur le bouton « Envoyer » dans WhatsApp pour confirmer votre commande avec notre équipe.'
                : 'Opening WhatsApp does not automatically send the message. Please review the pre-filled text and click "Send" yourself in WhatsApp to complete your order confirmation with our team.'}
            </p>
          </div>

          {createdOrders.length > 1 && (
            <p className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-blue-900">
              {isFrench
                ? 'Ouvrez chaque commande séparément et appuyez sur « Envoyer » dans WhatsApp.'
                : 'Open each order separately and press “Send” in WhatsApp.'}
            </p>
          )}

          {createdOrders.map(({ order, message }) => {
            const isDishOrder = order.order_type === 'dish';
            const sectionLabel = isDishOrder
              ? (isFrench ? 'Cuisine' : 'Dishes')
              : (isFrench ? 'Marché Africain' : 'African Market');
            const waUrl = whatsappService.buildWhatsAppUrl(order.whatsapp_number_used, message);
            const waWebUrl = whatsappService.buildWhatsAppWebUrl(order.whatsapp_number_used, message);

            return (
              <section key={order.id} className="space-y-4 rounded-2xl border border-slate-200 p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                      {sectionLabel}
                    </span>
                    <h2 className="font-mono text-sm font-black text-slate-900">
                      {order.order_number}
                    </h2>
                  </div>
                  <span className="text-sm font-black text-slate-900">
                    {formatCurrency(order.estimated_total_cents)}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => orderService.markWhatsAppOpened(order.id)}
                    className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center justify-center space-x-2 shadow-lg shadow-emerald-600/20 transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{t('checkout.open_whatsapp')}</span>
                  </a>

                  <a
                    href={waWebUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => orderService.markWhatsAppOpened(order.id)}
                    className="py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs flex items-center justify-center space-x-2 shadow-sm transition"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>{t('checkout.open_web')}</span>
                  </a>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-700">
                      {isFrench ? 'Message prérempli' : 'Pre-filled WhatsApp message'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyMessage(order.id, message)}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition"
                    >
                      {copiedOrderId === order.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{isFrench ? 'Copié !' : 'Copied!'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>{t('checkout.copy_message')}</span>
                        </>
                      )}
                    </button>
                  </div>
                  {copyErrorOrderId === order.id && (
                    <p role="status" className="text-[10px] font-semibold text-rose-700">
                      {isFrench ? 'Impossible de copier le message.' : 'Unable to copy the message.'}
                    </p>
                  )}
                  <pre className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap font-mono leading-relaxed max-h-60 overflow-y-auto">
                    {message}
                  </pre>
                </div>
              </section>
            );
          })}

          {/* Footer Back to Home Button */}
          <div className="text-center pt-4 border-t border-slate-100">
            <button
              onClick={() => navigate('/')}
              className="inline-flex items-center space-x-2 text-xs font-bold text-slate-500 hover:text-orange-600 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isFrench ? 'Retourner à la boutique' : 'Return to shop'}</span>
            </button>
          </div>

        </div>
      </div>
    );
  }

  // CHECKOUT FORM VIEW
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
      
      {/* Back button */}
      <div className="mb-6">
        <Link
          to="/cart"
          className="inline-flex items-center space-x-2 text-xs font-bold text-slate-500 hover:text-orange-600 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isFrench ? 'Retour au panier' : 'Back to cart'}</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Form: Delivery & Contact details */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-sm space-y-8">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {t('checkout.title')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {t('checkout.subtitle')}
              </p>
            </div>

            {errorMessage && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start space-x-3 text-rose-800 text-xs font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {profileStorageError && profileStorageError !== 'save' && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold" role="status">
                {profileStorageError === 'load'
                  ? isFrench
                    ? 'Les coordonnées mémorisées n’ont pas pu être lues. Vous pouvez continuer la commande.'
                    : 'Saved details could not be read. You can continue with your order.'
                  : isFrench
                    ? 'Impossible d’effacer les coordonnées mémorisées sur cet appareil.'
                    : 'Unable to clear the saved details from this device.'}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              
              {/* Customer Contact */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
                    {isFrench ? '1. Coordonnées' : '1. Contact Information'}
                  </h3>
                  {savedCustomerProfile && (
                    <button
                      type="button"
                      onClick={handleClearSavedProfile}
                      className="text-[11px] font-semibold text-slate-500 hover:text-rose-600"
                    >
                      {isFrench ? 'Effacer les coordonnées mémorisées' : 'Forget saved details'}
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  {isFrench
                    ? 'Après la commande, ces informations seront mémorisées dans ce navigateur pour vos prochains achats. Vous pouvez les effacer à tout moment.'
                    : 'After your order, these details will be saved in this browser for future purchases. You can clear them at any time.'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('checkout.first_name')} *
                    </label>
                    <input
                      type="text"
                      required
                      value={customer.firstName}
                      onChange={(e) => setCustomer((c) => ({ ...c, firstName: e.target.value }))}
                      placeholder="Jane"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('checkout.last_name')} *
                    </label>
                    <input
                      type="text"
                      required
                      value={customer.lastName}
                      onChange={(e) => setCustomer((c) => ({ ...c, lastName: e.target.value }))}
                      placeholder="Doe"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('checkout.phone')} *
                    </label>
                    <input
                      type="tel"
                      required
                      value={customer.phone}
                      onChange={(e) => setCustomer((c) => ({ ...c, phone: e.target.value }))}
                      placeholder="+1 (555) 123-4567"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('checkout.email')}
                    </label>
                    <input
                      type="email"
                      value={customer.email}
                      onChange={(e) => setCustomer((c) => ({ ...c, email: e.target.value }))}
                      placeholder="jane.doe@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Shipping Address */}
              <div className="space-y-4 pt-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2">
                  {isFrench ? '2. Adresse de Livraison (USA)' : '2. Shipping Address (USA)'}
                </h3>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('checkout.address_line1')} *
                  </label>
                  <input
                    type="text"
                    required
                    value={customer.addressLine1}
                    onChange={(e) => setCustomer((c) => ({ ...c, addressLine1: e.target.value }))}
                    placeholder="742 Evergreen Terrace"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('checkout.address_line2')}
                  </label>
                  <input
                    type="text"
                    value={customer.addressLine2}
                    onChange={(e) => setCustomer((c) => ({ ...c, addressLine2: e.target.value }))}
                    placeholder="Apt 4B, Suite 100"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('checkout.city')} *
                    </label>
                    <input
                      type="text"
                      required
                      value={customer.city}
                      onChange={(e) => setCustomer((c) => ({ ...c, city: e.target.value }))}
                      placeholder="Springfield"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('checkout.state')} *
                    </label>
                    <select
                      value={customer.state}
                      onChange={(e) => setCustomer((c) => ({ ...c, state: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:ring-2 focus:ring-orange-500 focus:outline-none bg-white"
                    >
                      {US_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('checkout.zip_code')} *
                    </label>
                    <input
                      type="text"
                      required
                      value={customer.zipCode}
                      onChange={(e) => setCustomer((c) => ({ ...c, zipCode: e.target.value }))}
                      placeholder="97477"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('checkout.notes')}
                  </label>
                  <textarea
                    rows={2}
                    value={customer.notes}
                    onChange={(e) => setCustomer((c) => ({ ...c, notes: e.target.value }))}
                    placeholder="e.g. Please leave package on porch"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Submit CTA */}
              <div className="pt-4 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-4 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm flex items-center justify-center space-x-2 shadow-lg shadow-emerald-600/20 transition disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>{t('checkout.submitting')}</span>
                    </>
                  ) : (
                    <>
                      <MessageCircle className="w-5 h-5" />
                      <span>{t('checkout.submit')}</span>
                    </>
                  )}
                </button>
              </div>

            </form>
          </div>
        </div>

        {/* Right Summary: Verified items snapshot */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6 sticky top-28">
            <h2 className="text-base font-black text-slate-900 tracking-tight">
              {isFrench ? 'Articles dans la commande' : 'Order Overview'}
            </h2>

            <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between text-xs">
                  <div className="pr-3">
                    <span className="font-bold text-slate-900 block truncate max-w-[170px]">
                      {isFrench ? item.product.name_fr : item.product.name_en}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Qty: {item.quantity} × {formatCurrency(item.unitPriceCents)}
                    </span>
                  </div>
                  <span className="font-black text-slate-900">
                    {formatCurrency(item.unitPriceCents * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {/* Coupon Code Input */}
            <div className="pt-2">
              <form onSubmit={handleApplyPromo} className="flex gap-2">
                <input
                  type="text"
                  placeholder={isFrench ? 'Code promo (ex. WELCOME10)' : 'Promo code (e.g. WELCOME10)'}
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-mono uppercase font-bold focus:outline-none focus:ring-1 focus:ring-orange-500"
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                >
                  {isFrench ? 'Appliquer' : 'Apply'}
                </button>
              </form>
              {promoError && (
                <span className="text-[10px] text-rose-600 font-semibold mt-1 block">
                  {promoError}
                </span>
              )}
              {appliedPromo && (
                <div className="flex items-center justify-between mt-1.5 text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                  <span>Code: {appliedPromo.code}</span>
                  <span>-{formatCurrency(appliedPromo.discountCents)}</span>
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>{t('common.subtotal')}</span>
                <span className="font-bold text-slate-900">{formatCurrency(subtotalCents)}</span>
              </div>
              {appliedPromo && (
                <div className="flex justify-between text-emerald-600 font-bold">
                  <span>Promotion ({appliedPromo.code})</span>
                  <span>-{formatCurrency(appliedPromo.discountCents)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>{t('common.shipping')}</span>
                <span className="font-semibold text-emerald-600">{t('common.to_be_confirmed')}</span>
              </div>
              <div className="flex justify-between items-baseline pt-2 border-t border-slate-100">
                <span className="font-black text-slate-900 text-sm">{t('common.total')}</span>
                <span className="text-xl font-black text-orange-600">
                  {formatCurrency(finalEstimatedTotal)}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-start space-x-2.5 text-[11px] text-slate-600 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                {isFrench
                  ? 'Vos coordonnées sont enregistrées de façon sécurisée avant ouverture de WhatsApp. Aucun numéro de carte bancaire requis.'
                  : 'Your order details are securely recorded before opening WhatsApp. No credit card information required.'}
              </span>
            </div>

          </div>
        </div>

      </div>

    </div>
  );
};
