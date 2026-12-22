import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ChevronRight,
  Loader2,
  LogOut,
  MapPin,
  Package,
  Pencil,
  Plus,
  Star,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  accountErrorMessage,
  accountService,
  CustomerAddress,
  CustomerAddressInput,
} from '../../services/accountService';
import { Order } from '../../types/order';
import { formatCurrency } from '../../utils/currency';
import { AddressForm, EMPTY_ADDRESS } from '../../components/account/AddressForm';
import { FormMessage, authInputClass, authLabelClass } from '../../components/account/AuthCard';
import { orderStatusClass, orderStatusLabel } from '../../components/account/orderStatus';

type Tab = 'orders' | 'addresses' | 'profile';
const TABS: Tab[] = ['orders', 'addresses', 'profile'];

export const AccountPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');
  const { user, adminUser, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedTab = searchParams.get('tab') as Tab | null;
  const tab: Tab = requestedTab && TABS.includes(requestedTab) ? requestedTab : 'orders';
  const passwordUpdated = Boolean((location.state as { passwordUpdated?: boolean } | null)?.passwordUpdated);

  if (!user) return null; // AccountGuard renders this page only for signed-in users.

  const tabLabels: Record<Tab, { label: string; icon: React.ReactNode }> = {
    orders: { label: isFrench ? 'Mes commandes' : 'My orders', icon: <Package className="w-4 h-4" /> },
    addresses: { label: isFrench ? 'Mes adresses' : 'My addresses', icon: <MapPin className="w-4 h-4" /> },
    profile: { label: isFrench ? 'Mon profil' : 'My profile', icon: <UserRound className="w-4 h-4" /> },
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {isFrench ? 'Mon compte' : 'My account'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {user.fullName ? `${user.fullName} · ` : ''}
            {user.email}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {adminUser && (
            <Link to="/admin" className="text-xs font-bold text-slate-500 hover:text-orange-600">
              {isFrench ? 'Portail admin' : 'Admin portal'}
            </Link>
          )}
          <button
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:text-rose-600 hover:border-rose-200 transition"
          >
            <LogOut className="w-4 h-4" />
            {isFrench ? 'Se déconnecter' : 'Sign out'}
          </button>
        </div>
      </div>

      {passwordUpdated && (
        <div className="pt-6">
          <FormMessage tone="success">
            {isFrench ? 'Votre mot de passe a été mis à jour.' : 'Your password has been updated.'}
          </FormMessage>
        </div>
      )}

      <nav className="flex gap-2 pt-6 overflow-x-auto" aria-label={isFrench ? 'Sections du compte' : 'Account sections'}>
        {TABS.map((key) => (
          <button
            key={key}
            onClick={() => setSearchParams(key === 'orders' ? {} : { tab: key }, { replace: true })}
            aria-current={tab === key ? 'page' : undefined}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition ${
              tab === key ? 'bg-orange-600 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300'
            }`}
          >
            {tabLabels[key].icon}
            {tabLabels[key].label}
          </button>
        ))}
      </nav>

      <div className="pt-6">
        {tab === 'orders' && <OrdersTab userId={user.id} isFrench={isFrench} />}
        {tab === 'addresses' && <AddressesTab userId={user.id} isFrench={isFrench} />}
        {tab === 'profile' && <ProfileTab isFrench={isFrench} />}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

const OrdersTab: React.FC<{ userId: string; isFrench: boolean }> = ({ userId, isFrench }) => {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    accountService
      .listMyOrders(userId)
      .then((data) => !cancelled && setOrders(data))
      .catch((err) => !cancelled && setError(accountErrorMessage(err, isFrench)));
    return () => {
      cancelled = true;
    };
  }, [userId, isFrench]);

  if (error) return <FormMessage tone="error">{error}</FormMessage>;
  if (!orders) return <TabLoader />;

  if (orders.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
        <Package className="w-10 h-10 text-slate-300 mx-auto" />
        <p className="text-sm text-slate-600">
          {isFrench
            ? 'Vous n’avez pas encore passé de commande avec ce compte.'
            : 'You have not placed any order with this account yet.'}
        </p>
        <Link to="/" className="inline-block px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-bold">
          {isFrench ? 'Découvrir la boutique' : 'Browse the store'}
        </Link>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {orders.map((order) => {
        const itemCount = order.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
        return (
          <li key={order.id}>
            <Link
              to={`/account/orders/${order.id}`}
              className="flex items-center gap-4 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 hover:border-orange-300 hover:shadow-sm transition"
            >
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-black text-slate-900">{order.order_number}</span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${orderStatusClass(order.status)}`}>
                    {orderStatusLabel(order.status, isFrench)}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {new Date(order.created_at).toLocaleDateString(isFrench ? 'fr-FR' : 'en-US', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                  {' · '}
                  {itemCount} {isFrench ? (itemCount > 1 ? 'articles' : 'article') : itemCount > 1 ? 'items' : 'item'}
                </p>
              </div>
              <span className="font-black text-slate-900">{formatCurrency(order.estimated_total_cents)}</span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
};

// ---------------------------------------------------------------------------
// Addresses
// ---------------------------------------------------------------------------

const AddressesTab: React.FC<{ userId: string; isFrench: boolean }> = ({ userId, isFrench }) => {
  const [addresses, setAddresses] = useState<CustomerAddress[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id?: string; initial: CustomerAddressInput } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setAddresses(await accountService.listAddresses());
      setLoadError(null);
    } catch (err) {
      setLoadError(accountErrorMessage(err, isFrench));
    }
  }, [isFrench]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (input: CustomerAddressInput) => {
    setSaving(true);
    setSaveError(null);
    try {
      // The first saved address becomes the default one.
      const isFirst = (addresses?.length ?? 0) === 0;
      await accountService.saveAddress(userId, { ...input, is_default: input.is_default || isFirst }, editing?.id);
      setEditing(null);
      await load();
    } catch (err) {
      setSaveError(accountErrorMessage(err, isFrench));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (address: CustomerAddress) => {
    const confirmed = window.confirm(isFrench ? 'Supprimer cette adresse ?' : 'Delete this address?');
    if (!confirmed) return;
    setBusyId(address.id);
    try {
      await accountService.deleteAddress(address.id);
      await load();
    } catch (err) {
      setLoadError(accountErrorMessage(err, isFrench));
    } finally {
      setBusyId(null);
    }
  };

  const handleSetDefault = async (address: CustomerAddress) => {
    setBusyId(address.id);
    try {
      await accountService.setDefaultAddress(address.id);
      await load();
    } catch (err) {
      setLoadError(accountErrorMessage(err, isFrench));
    } finally {
      setBusyId(null);
    }
  };

  if (editing) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <h2 className="text-lg font-black text-slate-900 mb-4">
          {editing.id ? (isFrench ? 'Modifier l’adresse' : 'Edit address') : isFrench ? 'Nouvelle adresse' : 'New address'}
        </h2>
        <AddressForm
          initial={editing.initial}
          submitting={saving}
          error={saveError}
          onSubmit={handleSave}
          onCancel={() => {
            setEditing(null);
            setSaveError(null);
          }}
        />
      </div>
    );
  }

  if (loadError && !addresses) return <FormMessage tone="error">{loadError}</FormMessage>;
  if (!addresses) return <TabLoader />;

  return (
    <div className="space-y-4">
      {loadError && <FormMessage tone="error">{loadError}</FormMessage>}
      <button
        onClick={() => setEditing({ initial: EMPTY_ADDRESS })}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold"
      >
        <Plus className="w-4 h-4" />
        {isFrench ? 'Ajouter une adresse' : 'Add an address'}
      </button>

      {addresses.length === 0 ? (
        <p className="text-sm text-slate-500">
          {isFrench
            ? 'Aucune adresse enregistrée. Votre adresse par défaut sera préremplie lors de vos commandes.'
            : 'No saved address. Your default address will be pre-filled at checkout.'}
        </p>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {addresses.map((address) => (
            <li
              key={address.id}
              className={`bg-white rounded-2xl border p-5 space-y-3 ${address.is_default ? 'border-orange-300' : 'border-slate-200'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-slate-900">
                  {address.label || `${address.first_name} ${address.last_name}`}
                </span>
                {address.is_default && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                    {isFrench ? 'Par défaut' : 'Default'}
                  </span>
                )}
              </div>
              <address className="not-italic text-sm text-slate-600 leading-relaxed">
                {address.first_name} {address.last_name}
                <br />
                {address.address_line1}
                {address.address_line2 ? `, ${address.address_line2}` : ''}
                <br />
                {address.city}, {address.state} {address.zip_code}
                <br />
                {address.phone}
              </address>
              <div className="flex flex-wrap gap-3 pt-1 text-xs font-bold">
                <button
                  onClick={() => setEditing({ id: address.id, initial: { ...address } })}
                  className="inline-flex items-center gap-1 text-slate-600 hover:text-orange-600"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {isFrench ? 'Modifier' : 'Edit'}
                </button>
                {!address.is_default && (
                  <button
                    onClick={() => handleSetDefault(address)}
                    disabled={busyId === address.id}
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-orange-600 disabled:opacity-50"
                  >
                    <Star className="w-3.5 h-3.5" />
                    {isFrench ? 'Définir par défaut' : 'Set as default'}
                  </button>
                )}
                <button
                  onClick={() => handleDelete(address)}
                  disabled={busyId === address.id}
                  className="inline-flex items-center gap-1 text-slate-600 hover:text-rose-600 disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {isFrench ? 'Supprimer' : 'Delete'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Profile, password and account deletion
// ---------------------------------------------------------------------------

const ProfileTab: React.FC<{ isFrench: boolean }> = ({ isFrench }) => {
  const { user, adminUser, refreshProfile, updatePassword } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);

  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deleteKeyword = isFrench ? 'SUPPRIMER' : 'DELETE';

  const handleProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMessage(null);
    if (phone.trim() && phone.replace(/\D/g, '').length < 10) {
      setProfileMessage({
        tone: 'error',
        text: isFrench ? 'Numéro de téléphone invalide (au moins 10 chiffres).' : 'Invalid phone number (at least 10 digits).',
      });
      return;
    }
    setSavingProfile(true);
    try {
      await accountService.updateProfile(fullName, phone);
      await refreshProfile();
      setProfileMessage({ tone: 'success', text: isFrench ? 'Profil enregistré.' : 'Profile saved.' });
    } catch (err) {
      setProfileMessage({ tone: 'error', text: accountErrorMessage(err, isFrench) });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage(null);
    if (newPassword.length < 8) {
      setPasswordMessage({
        tone: 'error',
        text: isFrench ? 'Le mot de passe doit contenir au moins 8 caractères.' : 'The password must be at least 8 characters long.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage({
        tone: 'error',
        text: isFrench ? 'Les deux mots de passe ne correspondent pas.' : 'The two passwords do not match.',
      });
      return;
    }
    setSavingPassword(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMessage({ tone: 'success', text: isFrench ? 'Mot de passe modifié.' : 'Password changed.' });
    } catch (err) {
      setPasswordMessage({ tone: 'error', text: accountErrorMessage(err, isFrench) });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText.trim().toUpperCase() !== deleteKeyword) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await accountService.deleteMyAccount();
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteError(accountErrorMessage(err, isFrench));
      setDeleting(false);
    }
  };

  const cardClass = 'bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4';

  return (
    <div className="space-y-6 max-w-2xl">
      <form onSubmit={handleProfile} className={cardClass}>
        <h2 className="text-lg font-black text-slate-900">{isFrench ? 'Informations' : 'Details'}</h2>
        {profileMessage && <FormMessage tone={profileMessage.tone}>{profileMessage.text}</FormMessage>}
        <div>
          <label htmlFor="profile-email" className={authLabelClass}>E-mail</label>
          <input id="profile-email" value={user?.email ?? ''} disabled className={`${authInputClass} bg-slate-50 text-slate-500`} />
        </div>
        <div>
          <label htmlFor="profile-name" className={authLabelClass}>{isFrench ? 'Nom complet' : 'Full name'}</label>
          <input id="profile-name" autoComplete="name" maxLength={120}
            value={fullName} onChange={(e) => setFullName(e.target.value)} className={authInputClass} />
        </div>
        <div>
          <label htmlFor="profile-phone" className={authLabelClass}>{isFrench ? 'Téléphone' : 'Phone'}</label>
          <input id="profile-phone" type="tel" autoComplete="tel"
            value={phone} onChange={(e) => setPhone(e.target.value)} className={authInputClass} />
        </div>
        <button type="submit" disabled={savingProfile}
          className="px-5 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-black inline-flex items-center gap-2 disabled:opacity-50">
          {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
          {isFrench ? 'Enregistrer' : 'Save'}
        </button>
      </form>

      <form onSubmit={handlePassword} className={cardClass}>
        <h2 className="text-lg font-black text-slate-900">{isFrench ? 'Mot de passe' : 'Password'}</h2>
        {passwordMessage && <FormMessage tone={passwordMessage.tone}>{passwordMessage.text}</FormMessage>}
        <div>
          <label htmlFor="profile-new-password" className={authLabelClass}>{isFrench ? 'Nouveau mot de passe' : 'New password'}</label>
          <input id="profile-new-password" type="password" autoComplete="new-password" minLength={8}
            value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={authInputClass} />
        </div>
        <div>
          <label htmlFor="profile-confirm-password" className={authLabelClass}>{isFrench ? 'Confirmer' : 'Confirm'}</label>
          <input id="profile-confirm-password" type="password" autoComplete="new-password"
            value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={authInputClass} />
        </div>
        <button type="submit" disabled={savingPassword || !newPassword}
          className="px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-black inline-flex items-center gap-2 disabled:opacity-50">
          {savingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
          {isFrench ? 'Changer le mot de passe' : 'Change password'}
        </button>
      </form>

      {!adminUser && (
        <form onSubmit={handleDelete} className="bg-white rounded-2xl border border-rose-200 p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-black text-rose-700">{isFrench ? 'Supprimer mon compte' : 'Delete my account'}</h2>
          <p className="text-sm text-slate-600">
            {isFrench
              ? 'Votre compte, votre profil et vos adresses seront supprimés définitivement. Vos commandes passées sont conservées pour notre comptabilité, mais ne seront plus rattachées à un compte.'
              : 'Your account, profile and addresses will be permanently deleted. Past orders are kept for our records, but will no longer be linked to an account.'}
          </p>
          {deleteError && <FormMessage tone="error">{deleteError}</FormMessage>}
          <div>
            <label htmlFor="delete-confirm" className={authLabelClass}>
              {isFrench ? `Tapez ${deleteKeyword} pour confirmer` : `Type ${deleteKeyword} to confirm`}
            </label>
            <input id="delete-confirm" value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)} className={authInputClass} />
          </div>
          <button type="submit" disabled={deleting || deleteConfirmText.trim().toUpperCase() !== deleteKeyword}
            className="px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-black inline-flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed">
            {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
            {isFrench ? 'Supprimer définitivement' : 'Delete permanently'}
          </button>
        </form>
      )}
    </div>
  );
};

const TabLoader: React.FC = () => (
  <div className="py-16 flex justify-center">
    <Loader2 className="w-7 h-7 animate-spin text-orange-600" />
  </div>
);
