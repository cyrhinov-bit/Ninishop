import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ArrowLeft, CreditCard, Loader2, Lock, RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { promotionService } from '../../services/promotionService';
import { accountService, CustomerAddress } from '../../services/accountService';
import {
  checkoutErrorMessage,
  CheckoutError,
  checkoutService,
  ShippingRateOption,
} from '../../services/checkoutService';
import { formatCurrency } from '../../utils/currency';
import {
  clearSavedCustomerProfile,
  readSavedCustomerProfile,
  saveCustomerProfile,
  SavedCustomerProfile,
} from '../../utils/customerProfile';
import { CustomerInfo } from '../../types/order';
import { US_STATES } from '../../utils/usStates';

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

const addressToCustomer = (address: CustomerAddress): Partial<CustomerInfo> => ({
  firstName: address.first_name,
  lastName: address.last_name,
  phone: address.phone,
  addressLine1: address.address_line1,
  addressLine2: address.address_line2 ?? '',
  city: address.city,
  state: address.state,
  zipCode: address.zip_code,
  country: address.country,
});

const normalize = (value?: string | null) => (value ?? '').trim().toLowerCase();

/** True when the checkout address is already one of the saved addresses. */
const isSavedAddress = (customer: CustomerInfo, addresses: CustomerAddress[]) =>
  addresses.some(
    (a) =>
      normalize(a.address_line1) === normalize(customer.addressLine1) &&
      normalize(a.address_line2) === normalize(customer.addressLine2) &&
      normalize(a.city) === normalize(customer.city) &&
      normalize(a.state) === normalize(customer.state) &&
      normalize(a.zip_code) === normalize(customer.zipCode)
  );

const inputClass =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none';
const labelClass = 'block text-xs font-bold text-slate-700 mb-1';

export const CheckoutPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');
  const language: 'en' | 'fr' = isFrench ? 'fr' : 'en';
  const [searchParams] = useSearchParams();
  const paymentCancelled = searchParams.get('payment') === 'cancelled';

  const { items, subtotalCents, hasUnavailableItems, refreshAvailability } = useCart();
  const { user, loading: authLoading } = useAuth();

  const [initialProfileResult] = useState(readSavedCustomerProfile);
  const [savedCustomerProfile, setSavedCustomerProfile] = useState<SavedCustomerProfile | null>(
    initialProfileResult.profile
  );
  const [customer, setCustomer] = useState<CustomerInfo>(() => ({
    ...EMPTY_CUSTOMER_INFO,
    ...initialProfileResult.profile,
  }));
  const [profileStorageError, setProfileStorageError] = useState<'load' | 'clear' | null>(
    initialProfileResult.hasError ? 'load' : null
  );

  // Saved addresses of the signed-in customer
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [saveAddressToAccount, setSaveAddressToAccount] = useState(true);

  // Shipping rates (always from Shippo, never estimated in the browser)
  const [rates, setRates] = useState<ShippingRateOption[] | null>(null);
  const [ratesKey, setRatesKey] = useState<string | null>(null);
  const [ratesLoading, setRatesLoading] = useState(false);
  const [ratesError, setRatesError] = useState<string | null>(null);
  const [selectedRateId, setSelectedRateId] = useState<string | null>(null);
  const [parcelCount, setParcelCount] = useState(1);

  // Promo code
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountCents: number } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Re-check stock before ordering: the saved cart may be out of date.
  useEffect(() => {
    refreshAvailability();
  }, [refreshAvailability]);

  useEffect(() => {
    if (!user) {
      setSavedAddresses([]);
      return;
    }
    let cancelled = false;
    accountService
      .listAddresses()
      .then((addresses) => {
        if (cancelled) return;
        setSavedAddresses(addresses);
        const preferred = addresses.find((a) => a.is_default) ?? addresses[0];
        setCustomer((prev) => ({
          ...prev,
          ...(preferred ? addressToCustomer(preferred) : {}),
          email: prev.email || user.email,
        }));
      })
      .catch((err) => console.error('Unable to load saved addresses', err));
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Rates are only valid for the cart and address they were quoted for.
  const currentKey = useMemo(
    () =>
      JSON.stringify({
        items: items.map((i) => [i.productId, i.variantId ?? '', i.quantity]),
        address: [customer.addressLine1, customer.addressLine2, customer.city, customer.state, customer.zipCode].map(
          normalize
        ),
      }),
    [items, customer.addressLine1, customer.addressLine2, customer.city, customer.state, customer.zipCode]
  );
  const ratesAreCurrent = rates !== null && ratesKey === currentKey;
  const selectedRate = ratesAreCurrent ? rates.find((r) => r.id === selectedRateId) ?? null : null;

  if (items.length === 0) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 text-center bg-white rounded-3xl border border-slate-200">
        <AlertCircle className="w-12 h-12 text-orange-600 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-slate-900 mb-2">{t('cart.empty')}</h2>
        <Link to="/" className="inline-block mt-4 px-6 py-2.5 rounded-xl bg-orange-600 text-white font-bold text-xs">
          {t('cart.empty_cta')}
        </Link>
      </div>
    );
  }

  const set = (field: keyof CustomerInfo) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => setCustomer((c) => ({ ...c, [field]: e.target.value }));

  /** Browser-side checks only to avoid a pointless request; the server re-validates. */
  const validateContact = (): string | null => {
    if (!customer.firstName.trim() || !customer.lastName.trim()) {
      return isFrench ? 'Indiquez votre prénom et votre nom.' : 'Enter your first and last name.';
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test((customer.email ?? '').trim())) {
      return isFrench ? 'Indiquez une adresse e-mail valide (pour la confirmation et le suivi).' : 'Enter a valid email (for confirmation and tracking).';
    }
    if (customer.phone.replace(/\D/g, '').length < 10) {
      return isFrench ? 'Numéro de téléphone invalide (au moins 10 chiffres).' : 'Invalid phone number (at least 10 digits).';
    }
    if (!customer.addressLine1.trim() || !customer.city.trim()) {
      return isFrench ? 'Complétez l’adresse de livraison.' : 'Complete the shipping address.';
    }
    if (!/^\d{5}(-\d{4})?$/.test(customer.zipCode.trim())) {
      return isFrench ? 'Le code postal doit comporter 5 chiffres (ex. 90210).' : 'ZIP code must be 5 digits (e.g. 90210).';
    }
    return null;
  };

  const loadRates = async (keepSelection: boolean) => {
    setRatesError(null);
    const problem = validateContact();
    if (problem) {
      setRatesError(problem);
      return;
    }
    setRatesLoading(true);
    const previous = selectedRate;
    try {
      const quote = await checkoutService.getShippingRates(items, customer, language);
      setRates(quote.rates);
      setRatesKey(currentKey);
      setParcelCount(quote.parcelCount);
      // Keep the same carrier service if it is still offered; the customer
      // must see (and confirm) its possibly new price.
      const same =
        keepSelection && previous
          ? quote.rates.find((r) => r.carrier === previous.carrier && r.service_name === previous.service_name)
          : undefined;
      setSelectedRateId(same?.id ?? null);
    } catch (err) {
      setRates(null);
      setRatesKey(null);
      setSelectedRateId(null);
      setRatesError(checkoutErrorMessage(err, isFrench));
    } finally {
      setRatesLoading(false);
    }
  };

  const handleApplyPromo = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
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

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (hasUnavailableItems) {
      setErrorMessage(
        isFrench
          ? 'Certains articles de votre panier ne sont plus disponibles. Retournez au panier pour le corriger.'
          : 'Some items in your cart are no longer available. Go back to your cart to update it.'
      );
      return;
    }
    const problem = validateContact();
    if (problem) {
      setErrorMessage(problem);
      return;
    }
    if (!selectedRate) {
      setErrorMessage(isFrench ? 'Choisissez un mode de livraison.' : 'Please choose a shipping method.');
      return;
    }

    setSubmitting(true);
    try {
      const { url } = await checkoutService.createCheckout(
        items,
        customer,
        selectedRate.id,
        appliedPromo?.code ?? null,
        language
      );

      // Remember the details for next time (this device / the account).
      try {
        setSavedCustomerProfile(saveCustomerProfile(customer));
      } catch (storageError) {
        console.error('Unable to save customer profile locally.', storageError);
      }
      if (user && saveAddressToAccount && !isSavedAddress(customer, savedAddresses)) {
        await accountService
          .saveAddress(user.id, {
            label: null,
            first_name: customer.firstName,
            last_name: customer.lastName,
            phone: customer.phone,
            address_line1: customer.addressLine1,
            address_line2: customer.addressLine2 || null,
            city: customer.city,
            state: customer.state,
            zip_code: customer.zipCode,
            country: customer.country || 'United States',
            is_default: savedAddresses.length === 0,
          })
          .catch((err) => console.error('Unable to save the address to the account', err));
      }

      // The cart is cleared on the confirmation page, once Stripe confirms.
      window.location.assign(url);
    } catch (err) {
      setErrorMessage(checkoutErrorMessage(err, isFrench));
      if (err instanceof CheckoutError && (err.code === 'RATE_EXPIRED' || err.code === 'QUOTE_MISMATCH')) {
        await loadRates(true);
      }
      setSubmitting(false);
    }
  };

  const handleSelectSavedAddress = (id: string) => {
    const address = savedAddresses.find((a) => a.id === id);
    if (address) setCustomer((prev) => ({ ...prev, ...addressToCustomer(address) }));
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

  const canSaveAddress = Boolean(user) && !isSavedAddress(customer, savedAddresses);
  const discountCents = appliedPromo?.discountCents ?? 0;
  const shippingCents = selectedRate?.amount_cents ?? null;
  const totalBeforeTax = Math.max(0, subtotalCents - discountCents) + (shippingCents ?? 0);

  const deliveryText = (rate: ShippingRateOption) => {
    if (rate.estimated_days != null) {
      return isFrench
        ? `${rate.estimated_days} jour${rate.estimated_days > 1 ? 's' : ''} ouvré${rate.estimated_days > 1 ? 's' : ''} estimé${rate.estimated_days > 1 ? 's' : ''}`
        : `Est. ${rate.estimated_days} business day${rate.estimated_days > 1 ? 's' : ''}`;
    }
    return rate.duration_terms || (isFrench ? 'Délai non communiqué par le transporteur' : 'Delivery time not provided by the carrier');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
      <div className="mb-6">
        <Link
          to="/cart"
          className="inline-flex items-center space-x-2 text-xs font-bold text-slate-500 hover:text-orange-600 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isFrench ? 'Retour au panier' : 'Back to cart'}</span>
        </Link>
      </div>

      <form onSubmit={handlePay} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: contact, address, shipping method */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-sm space-y-8">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">{t('checkout.title')}</h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {isFrench
                  ? 'Renseignez votre adresse, choisissez votre transporteur, puis payez en toute sécurité par carte.'
                  : 'Enter your address, choose your carrier, then pay securely by card.'}
              </p>
            </div>

            {paymentCancelled && !errorMessage && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold" role="status">
                {isFrench
                  ? 'Le paiement a été annulé : aucun montant n’a été débité. Vous pouvez réessayer.'
                  : 'Payment was cancelled: you have not been charged. You can try again.'}
              </div>
            )}

            {errorMessage && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start space-x-3 text-rose-800 text-xs font-semibold" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {profileStorageError && (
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

            {!authLoading && !user && (
              <div className="p-4 rounded-2xl bg-orange-50 border border-orange-100 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                <span>
                  {isFrench
                    ? 'Vous avez un compte ? Connectez-vous pour préremplir votre adresse et suivre vos commandes.'
                    : 'Have an account? Sign in to pre-fill your address and track your orders.'}
                </span>
                <span className="flex gap-3 font-bold">
                  <Link to="/account/login" state={{ from: { pathname: '/checkout' } }} className="text-orange-600 hover:underline">
                    {isFrench ? 'Se connecter' : 'Sign in'}
                  </Link>
                  <Link to="/account/register" state={{ from: { pathname: '/checkout' } }} className="text-slate-600 hover:underline">
                    {isFrench ? 'Créer un compte' : 'Create an account'}
                  </Link>
                </span>
              </div>
            )}

            {savedAddresses.length > 0 && (
              <div>
                <label htmlFor="saved-address" className={labelClass}>
                  {isFrench ? 'Mes adresses enregistrées' : 'My saved addresses'}
                </label>
                <select
                  id="saved-address"
                  defaultValue={(savedAddresses.find((a) => a.is_default) ?? savedAddresses[0]).id}
                  onChange={(e) => handleSelectSavedAddress(e.target.value)}
                  className={`${inputClass} bg-white`}
                >
                  {savedAddresses.map((a) => (
                    <option key={a.id} value={a.id}>
                      {(a.label ? `${a.label} — ` : '') + `${a.address_line1}, ${a.city} ${a.state}`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* 1. Contact */}
            <section className="space-y-4">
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="co-first" className={labelClass}>{t('checkout.first_name')} *</label>
                  <input id="co-first" required autoComplete="given-name" value={customer.firstName} onChange={set('firstName')} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="co-last" className={labelClass}>{t('checkout.last_name')} *</label>
                  <input id="co-last" required autoComplete="family-name" value={customer.lastName} onChange={set('lastName')} className={inputClass} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="co-email" className={labelClass}>{t('checkout.email')} *</label>
                  <input id="co-email" type="email" required autoComplete="email" value={customer.email} onChange={set('email')} placeholder="jane.doe@example.com" className={inputClass} />
                </div>
                <div>
                  <label htmlFor="co-phone" className={labelClass}>{t('checkout.phone')} *</label>
                  <input id="co-phone" type="tel" required autoComplete="tel" value={customer.phone} onChange={set('phone')} placeholder="+1 (555) 123-4567" className={inputClass} />
                </div>
              </div>
            </section>

            {/* 2. Address */}
            <section className="space-y-4">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2">
                {isFrench ? '2. Adresse de livraison (USA)' : '2. Shipping Address (USA)'}
              </h3>
              <div>
                <label htmlFor="co-line1" className={labelClass}>{t('checkout.address_line1')} *</label>
                <input id="co-line1" required autoComplete="address-line1" value={customer.addressLine1} onChange={set('addressLine1')} placeholder="742 Evergreen Terrace" className={inputClass} />
              </div>
              <div>
                <label htmlFor="co-line2" className={labelClass}>{t('checkout.address_line2')}</label>
                <input id="co-line2" autoComplete="address-line2" value={customer.addressLine2} onChange={set('addressLine2')} placeholder="Apt 4B, Suite 100" className={inputClass} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="co-city" className={labelClass}>{t('checkout.city')} *</label>
                  <input id="co-city" required autoComplete="address-level2" value={customer.city} onChange={set('city')} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="co-state" className={labelClass}>{t('checkout.state')} *</label>
                  <select id="co-state" autoComplete="address-level1" value={customer.state} onChange={set('state')} className={`${inputClass} bg-white font-bold`}>
                    {US_STATES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="co-zip" className={labelClass}>{t('checkout.zip_code')} *</label>
                  <input id="co-zip" required autoComplete="postal-code" inputMode="numeric" value={customer.zipCode} onChange={set('zipCode')} placeholder="97477" className={`${inputClass} font-mono`} />
                </div>
              </div>
              <div>
                <label htmlFor="co-notes" className={labelClass}>{t('checkout.notes')}</label>
                <textarea id="co-notes" rows={2} value={customer.notes} onChange={set('notes')} className={`${inputClass} text-xs`} />
              </div>
              {canSaveAddress && (
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={saveAddressToAccount}
                    onChange={(e) => setSaveAddressToAccount(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                  />
                  {isFrench ? 'Enregistrer cette adresse dans mon compte' : 'Save this address to my account'}
                </label>
              )}
            </section>

            {/* 3. Shipping method */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
                  {isFrench ? '3. Choisissez votre mode de livraison' : '3. Choose Your Shipping Method'}
                </h3>
                {ratesAreCurrent && (
                  <button
                    type="button"
                    onClick={() => loadRates(true)}
                    disabled={ratesLoading}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-orange-600 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {isFrench ? 'Actualiser' : 'Refresh'}
                  </button>
                )}
              </div>

              {ratesError && (
                <p className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700" role="alert">
                  {ratesError}
                </p>
              )}

              {!ratesAreCurrent && (
                <div className="space-y-2">
                  {rates !== null && (
                    <p className="text-xs text-amber-700 font-semibold">
                      {isFrench
                        ? 'Votre adresse ou votre panier a changé : recalculez les frais de livraison.'
                        : 'Your address or cart changed: please recalculate shipping.'}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => loadRates(true)}
                    disabled={ratesLoading || hasUnavailableItems}
                    className="w-full py-3 px-4 rounded-xl border-2 border-dashed border-orange-300 text-orange-700 hover:bg-orange-50 font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {ratesLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Truck className="w-4 h-4" />}
                    {ratesLoading
                      ? isFrench ? 'Recherche des tarifs UPS, USPS et FedEx…' : 'Getting UPS, USPS and FedEx rates…'
                      : isFrench ? 'Afficher les tarifs de livraison' : 'Show shipping rates'}
                  </button>
                </div>
              )}

              {ratesAreCurrent && (
                <fieldset className="space-y-2" aria-label={isFrench ? 'Modes de livraison' : 'Shipping methods'}>
                  {parcelCount > 1 && (
                    <p className="text-[11px] text-slate-500">
                      {isFrench
                        ? `Votre commande sera expédiée en ${parcelCount} colis.`
                        : `Your order will ship in ${parcelCount} parcels.`}
                    </p>
                  )}
                  {rates.map((rate) => {
                    const checked = rate.id === selectedRateId;
                    return (
                      <label
                        key={rate.id}
                        className={`flex items-center gap-4 p-4 rounded-2xl border cursor-pointer transition ${
                          checked ? 'border-orange-500 bg-orange-50/60 ring-1 ring-orange-500' : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="shipping-rate"
                          value={rate.id}
                          checked={checked}
                          onChange={() => setSelectedRateId(rate.id)}
                          className="w-4 h-4 text-orange-600 focus:ring-orange-500"
                        />
                        <div className="w-12 h-8 flex items-center justify-center shrink-0">
                          {rate.carrier_logo_url ? (
                            <img src={rate.carrier_logo_url} alt={rate.carrier_name} className="max-w-full max-h-full object-contain" />
                          ) : (
                            <span className="text-[11px] font-black text-slate-600">{rate.carrier_name}</span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-slate-900">
                            {rate.carrier_name} · {rate.service_name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {deliveryText(rate)}
                            {rate.arrives_by ? ` · ${isFrench ? 'avant' : 'by'} ${rate.arrives_by}` : ''}
                          </p>
                        </div>
                        <span className="text-sm font-black text-slate-900">{formatCurrency(rate.amount_cents)}</span>
                      </label>
                    );
                  })}
                </fieldset>
              )}
            </section>
          </div>
        </div>

        {/* Right: summary + pay */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6 sticky top-28">
            <h2 className="text-base font-black text-slate-900 tracking-tight">
              {isFrench ? 'Récapitulatif' : 'Order Summary'}
            </h2>

            <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between text-xs">
                  <div className="pr-3">
                    <span className="font-bold text-slate-900 block truncate max-w-[170px]">
                      {isFrench ? item.product.name_fr : item.product.name_en}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {isFrench ? 'Qté' : 'Qty'}: {item.quantity} × {formatCurrency(item.unitPriceCents)}
                    </span>
                  </div>
                  <span className="font-black text-slate-900">{formatCurrency(item.unitPriceCents * item.quantity)}</span>
                </div>
              ))}
            </div>

            {/* Promo code (validated again on the server) */}
            <div>
              <div className="flex gap-2">
                <input
                  type="text"
                  aria-label={isFrench ? 'Code promo' : 'Promo code'}
                  placeholder={isFrench ? 'Code promo' : 'Promo code'}
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleApplyPromo(e);
                  }}
                  className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-mono uppercase font-bold focus:outline-none focus:ring-1 focus:ring-orange-500"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                >
                  {isFrench ? 'Appliquer' : 'Apply'}
                </button>
              </div>
              {promoError && <span className="text-[10px] text-rose-600 font-semibold mt-1 block">{promoError}</span>}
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
                <span>
                  {t('common.shipping')}
                  {selectedRate ? ` (${selectedRate.carrier_name})` : ''}
                </span>
                <span className="font-semibold text-slate-900">
                  {shippingCents != null ? formatCurrency(shippingCents) : isFrench ? 'À choisir' : 'Choose a method'}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{isFrench ? 'Taxes' : 'Taxes'}</span>
                <span className="font-semibold text-slate-500">
                  {isFrench ? 'Calculées au paiement' : 'Calculated at payment'}
                </span>
              </div>
              <div className="flex justify-between items-baseline pt-2 border-t border-slate-100">
                <span className="font-black text-slate-900 text-sm">
                  {isFrench ? 'Total hors taxes' : 'Total before tax'}
                </span>
                <span className="text-xl font-black text-orange-600">{formatCurrency(totalBeforeTax)}</span>
              </div>
            </div>

            {hasUnavailableItems && (
              <p className="text-xs font-bold text-rose-600 text-center">
                {isFrench ? 'Certains articles ne sont plus disponibles. ' : 'Some items are no longer available. '}
                <Link to="/cart" className="underline">{isFrench ? 'Corriger mon panier' : 'Update my cart'}</Link>
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || hasUnavailableItems || !selectedRate}
              className="w-full py-4 px-6 rounded-2xl bg-orange-600 hover:bg-orange-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-orange-600/20 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <CreditCard className="w-5 h-5" />}
              <span>
                {submitting
                  ? isFrench ? 'Redirection vers le paiement…' : 'Redirecting to payment…'
                  : isFrench ? 'Payer par carte' : 'Pay by card'}
              </span>
            </button>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-[11px] text-slate-600 leading-relaxed">
              <p className="flex items-start gap-2">
                <Lock className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  {isFrench
                    ? 'Paiement sécurisé par Stripe. Vos données bancaires ne sont jamais enregistrées sur notre site.'
                    : 'Secure payment by Stripe. Your card details are never stored on our site.'}
                </span>
              </p>
              <p className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  {isFrench
                    ? 'Le montant final, taxes comprises, s’affiche sur la page de paiement avant votre validation.'
                    : 'The final amount, including tax, is shown on the payment page before you confirm.'}
                </span>
              </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
