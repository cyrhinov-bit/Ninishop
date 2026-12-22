import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { CustomerAddressInput } from '../../services/accountService';
import { US_STATES } from '../../utils/usStates';
import { FormMessage, authInputClass, authLabelClass } from './AuthCard';

export const EMPTY_ADDRESS: CustomerAddressInput = {
  label: '',
  first_name: '',
  last_name: '',
  phone: '',
  address_line1: '',
  address_line2: '',
  city: '',
  state: 'CA',
  zip_code: '',
  country: 'United States',
  is_default: false,
};

interface AddressFormProps {
  initial: CustomerAddressInput;
  submitting: boolean;
  error?: string | null;
  onSubmit: (address: CustomerAddressInput) => void;
  onCancel: () => void;
}

export const AddressForm: React.FC<AddressFormProps> = ({ initial, submitting, error, onSubmit, onCancel }) => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');
  const [address, setAddress] = useState<CustomerAddressInput>(initial);
  const [localError, setLocalError] = useState<string | null>(null);

  const set = (field: keyof CustomerAddressInput) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const value = e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value;
    setAddress((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (address.phone.replace(/\D/g, '').length < 10) {
      setLocalError(isFrench ? 'Numéro de téléphone invalide (au moins 10 chiffres).' : 'Invalid phone number (at least 10 digits).');
      return;
    }
    if (!/^\d{5}(-\d{4})?$/.test(address.zip_code.trim())) {
      setLocalError(isFrench ? 'Le code postal doit comporter 5 chiffres (ex. 90210).' : 'ZIP code must be 5 digits (e.g. 90210).');
      return;
    }
    onSubmit(address);
  };

  const message = localError || error;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {message && <FormMessage tone="error">{message}</FormMessage>}
      <div>
        <label htmlFor="addr-label" className={authLabelClass}>
          {isFrench ? 'Nom de l’adresse (facultatif)' : 'Address name (optional)'}
        </label>
        <input id="addr-label" maxLength={50} placeholder={isFrench ? 'Maison, Bureau…' : 'Home, Office…'}
          value={address.label ?? ''} onChange={set('label')} className={authInputClass} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="addr-first" className={authLabelClass}>{isFrench ? 'Prénom' : 'First name'}</label>
          <input id="addr-first" required autoComplete="given-name" maxLength={100}
            value={address.first_name} onChange={set('first_name')} className={authInputClass} />
        </div>
        <div>
          <label htmlFor="addr-last" className={authLabelClass}>{isFrench ? 'Nom' : 'Last name'}</label>
          <input id="addr-last" required autoComplete="family-name" maxLength={100}
            value={address.last_name} onChange={set('last_name')} className={authInputClass} />
        </div>
      </div>
      <div>
        <label htmlFor="addr-phone" className={authLabelClass}>{isFrench ? 'Téléphone' : 'Phone'}</label>
        <input id="addr-phone" type="tel" required autoComplete="tel"
          value={address.phone} onChange={set('phone')} className={authInputClass} />
      </div>
      <div>
        <label htmlFor="addr-line1" className={authLabelClass}>{isFrench ? 'Adresse' : 'Street address'}</label>
        <input id="addr-line1" required autoComplete="address-line1" maxLength={200}
          value={address.address_line1} onChange={set('address_line1')} className={authInputClass} />
      </div>
      <div>
        <label htmlFor="addr-line2" className={authLabelClass}>
          {isFrench ? 'Appartement, suite (facultatif)' : 'Apartment, suite (optional)'}
        </label>
        <input id="addr-line2" autoComplete="address-line2" maxLength={200}
          value={address.address_line2 ?? ''} onChange={set('address_line2')} className={authInputClass} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="addr-city" className={authLabelClass}>{isFrench ? 'Ville' : 'City'}</label>
          <input id="addr-city" required autoComplete="address-level2" maxLength={100}
            value={address.city} onChange={set('city')} className={authInputClass} />
        </div>
        <div>
          <label htmlFor="addr-state" className={authLabelClass}>{isFrench ? 'État' : 'State'}</label>
          <select id="addr-state" required autoComplete="address-level1"
            value={address.state} onChange={set('state')} className={authInputClass}>
            {US_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="addr-zip" className={authLabelClass}>{isFrench ? 'Code postal' : 'ZIP code'}</label>
          <input id="addr-zip" required autoComplete="postal-code" inputMode="numeric" maxLength={10}
            value={address.zip_code} onChange={set('zip_code')} className={authInputClass} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={address.is_default} onChange={set('is_default')}
          className="w-4 h-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500" />
        {isFrench ? 'Utiliser comme adresse par défaut' : 'Use as default address'}
      </label>
      <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
        <button type="button" onClick={onCancel}
          className="px-5 py-3 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50">
          {isFrench ? 'Annuler' : 'Cancel'}
        </button>
        <button type="submit" disabled={submitting}
          className="px-5 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-black flex items-center justify-center gap-2 disabled:opacity-50">
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          {isFrench ? 'Enregistrer l’adresse' : 'Save address'}
        </button>
      </div>
    </form>
  );
};
