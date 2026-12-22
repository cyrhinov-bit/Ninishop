import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Box, CheckCircle2, Loader2, Plug, Plus, Save, Trash2, XCircle } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import {
  adminShippingService,
  CarrierKey,
  ConnectionTest,
  ShippingBox,
  ShippingSettings,
} from '../../services/adminShippingService';
import { US_STATES } from '../../utils/usStates';

const inputClass = 'w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-orange-500';
const labelClass = 'block text-xs font-bold text-slate-700 mb-1';
const cardClass = 'bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4';

const CARRIERS: Array<{ key: CarrierKey; label: string }> = [
  { key: 'usps', label: 'USPS' },
  { key: 'ups', label: 'UPS' },
  { key: 'fedex', label: 'FedEx' },
];

const NEW_BOX: ShippingBox = {
  name: '',
  length: 12,
  width: 10,
  height: 6,
  distance_unit: 'in',
  max_weight: 20,
  empty_weight: 0.5,
  weight_unit: 'lb',
  is_active: true,
  display_order: 0,
};

const StatusLine: React.FC<{ ok?: boolean; label: string; detail?: string }> = ({ ok, label, detail }) => (
  <div className="flex items-start gap-2 text-xs">
    {ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
    <div>
      <span className="font-bold text-slate-900">{label}</span>
      {detail && <span className="block text-slate-500 break-words">{detail}</span>}
    </div>
  </div>
);

export const AdminShippingSettingsPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');
  const fr = (frText: string, enText: string) => (isFrench ? frText : enText);

  const [settings, setSettings] = useState<ShippingSettings | null>(null);
  const [boxes, setBoxes] = useState<ShippingBox[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [draftBox, setDraftBox] = useState<ShippingBox | null>(null);
  const [savingBox, setSavingBox] = useState(false);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<ConnectionTest | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const loadBoxes = () => adminShippingService.listBoxes().then(setBoxes);

  useEffect(() => {
    Promise.all([adminShippingService.getSettings().then(setSettings), loadBoxes()]).catch((err) =>
      setLoadError(err instanceof Error ? err.message : String(err))
    );
  }, []);

  const set = <K extends keyof ShippingSettings>(key: K, value: ShippingSettings[K]) =>
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));

  const toggleCarrier = (key: CarrierKey) => {
    if (!settings) return;
    const enabled = settings.enabled_carriers.includes(key)
      ? settings.enabled_carriers.filter((c) => c !== key)
      : [...settings.enabled_carriers, key];
    set('enabled_carriers', enabled);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    if (settings.enabled_carriers.length === 0) {
      setMessage({ tone: 'error', text: fr('Activez au moins un transporteur.', 'Enable at least one carrier.') });
      return;
    }
    setSavingSettings(true);
    setMessage(null);
    try {
      await adminShippingService.saveSettings(settings);
      setMessage({ tone: 'success', text: fr('Réglages enregistrés.', 'Settings saved.') });
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : String(err) });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveBox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftBox) return;
    if (draftBox.max_weight <= draftBox.empty_weight) {
      setMessage({ tone: 'error', text: fr('Le poids maximal doit dépasser le poids du carton vide.', 'Max weight must exceed the empty box weight.') });
      return;
    }
    setSavingBox(true);
    setMessage(null);
    try {
      await adminShippingService.saveBox({ ...draftBox, name: draftBox.name.trim() });
      setDraftBox(null);
      await loadBoxes();
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : String(err) });
    } finally {
      setSavingBox(false);
    }
  };

  const handleDeleteBox = async (box: ShippingBox) => {
    if (!box.id || !window.confirm(fr(`Supprimer le carton « ${box.name} » ?`, `Delete box "${box.name}"?`))) return;
    try {
      await adminShippingService.deleteBox(box.id);
      await loadBoxes();
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : String(err) });
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTest(null);
    setTestError(null);
    try {
      setTest(await adminShippingService.testConnection());
    } catch (err) {
      setTestError(err instanceof Error ? err.message : String(err));
    } finally {
      setTesting(false);
    }
  };

  const boxField = <K extends keyof ShippingBox>(key: K, value: ShippingBox[K]) =>
    setDraftBox((prev) => (prev ? { ...prev, [key]: value } : prev));

  return (
    <AdminLayout
      title={fr('Réglages paiement & livraison', 'Payment & Shipping Settings')}
      subtitle={fr('Adresse d’expédition, transporteurs, cartons et connexion Stripe / Shippo', 'Ship-from address, carriers, boxes and Stripe / Shippo connection')}
      actionButton={
        <Link to="/admin/shipping" className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold">
          <ArrowLeft className="w-4 h-4" />
          {fr('Expéditions', 'Shipping')}
        </Link>
      }
    >
      <div className="max-w-5xl space-y-8">
        {loadError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
            {loadError}
            <span className="block font-medium mt-1">
              {fr('La migration « online_payments_shipping » est-elle appliquée ?', 'Has the "online_payments_shipping" migration been applied?')}
            </span>
          </div>
        )}
        {message && (
          <div
            className={`p-4 rounded-2xl text-xs font-semibold border ${message.tone === 'error' ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}
            role="status"
          >
            {message.text}
          </div>
        )}

        {/* Connection test */}
        <div className={cardClass}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-black text-slate-900">{fr('Connexion Stripe & Shippo', 'Stripe & Shippo connection')}</h3>
              <p className="text-[11px] text-slate-500">
                {fr(
                  'Les clés secrètes sont stockées uniquement côté serveur (secrets Supabase) et ne sont jamais affichées ici.',
                  'Secret keys are stored server-side only (Supabase secrets) and are never shown here.'
                )}
              </p>
            </div>
            <button type="button" onClick={handleTest} disabled={testing} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50 shrink-0">
              {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plug className="w-4 h-4" />}
              {fr('Tester', 'Test')}
            </button>
          </div>
          {testError && <p className="text-xs text-rose-700 font-semibold">{testError}</p>}
          {test && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <StatusLine ok={test.stripe?.ok} label={`Stripe (${test.stripeMode ?? '?'})`} detail={test.stripe?.error} />
              <StatusLine ok={test.shippo?.ok} label={`Shippo (${test.shippoMode ?? '?'})`} detail={test.shippo?.error} />
              <StatusLine
                ok={test.modesMatch}
                label={fr('Modes cohérents', 'Modes consistent')}
                detail={test.modesMatch ? undefined : fr('Stripe et Shippo doivent être tous deux en test, ou tous deux en production.', 'Stripe and Shippo must both be test, or both live.')}
              />
              <StatusLine
                ok={test.settings?.ok}
                label={fr('Adresse d’expédition & cartons', 'Ship-from address & boxes')}
                detail={test.settings?.error ?? (test.settings ? `${test.settings.activeBoxes ?? 0} ${fr('carton(s) actif(s)', 'active box(es)')}` : undefined)}
              />
              {test.shippo?.carriers && test.shippo.carriers.length > 0 && (
                <div className="sm:col-span-2 text-[11px] text-slate-600">
                  <span className="font-bold">{fr('Comptes transporteurs Shippo', 'Shippo carrier accounts')} : </span>
                  {test.shippo.carriers.map((c) => `${c.carrier}${c.active ? '' : ` (${fr('inactif', 'inactive')})`}`).join(', ')}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Settings */}
        {settings && (
          <form onSubmit={handleSaveSettings} className={cardClass}>
            <h3 className="text-sm font-black text-slate-900">{fr('Adresse d’expédition (origine des colis)', 'Ship-from address')}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="origin-name" className={labelClass}>{fr('Nom', 'Name')} *</label>
                <input id="origin-name" required className={inputClass} value={settings.origin_name} onChange={(e) => set('origin_name', e.target.value)} />
              </div>
              <div>
                <label htmlFor="origin-company" className={labelClass}>{fr('Entreprise', 'Company')}</label>
                <input id="origin-company" className={inputClass} value={settings.origin_company ?? ''} onChange={(e) => set('origin_company', e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="origin-street1" className={labelClass}>{fr('Adresse', 'Street address')} *</label>
                <input id="origin-street1" required className={inputClass} value={settings.origin_street1} onChange={(e) => set('origin_street1', e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="origin-street2" className={labelClass}>{fr('Complément', 'Apt, suite')}</label>
                <input id="origin-street2" className={inputClass} value={settings.origin_street2 ?? ''} onChange={(e) => set('origin_street2', e.target.value)} />
              </div>
              <div>
                <label htmlFor="origin-city" className={labelClass}>{fr('Ville', 'City')} *</label>
                <input id="origin-city" required className={inputClass} value={settings.origin_city} onChange={(e) => set('origin_city', e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="origin-state" className={labelClass}>{fr('État', 'State')} *</label>
                  <select id="origin-state" required className={inputClass} value={settings.origin_state} onChange={(e) => set('origin_state', e.target.value)}>
                    <option value="">—</option>
                    {US_STATES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="origin-zip" className={labelClass}>ZIP *</label>
                  <input id="origin-zip" required pattern="\d{5}(-\d{4})?" className={inputClass} value={settings.origin_zip} onChange={(e) => set('origin_zip', e.target.value)} />
                </div>
              </div>
              <div>
                <label htmlFor="origin-phone" className={labelClass}>{fr('Téléphone', 'Phone')} *</label>
                <input id="origin-phone" required type="tel" className={inputClass} value={settings.origin_phone} onChange={(e) => set('origin_phone', e.target.value)} />
              </div>
              <div>
                <label htmlFor="origin-email" className={labelClass}>Email</label>
                <input id="origin-email" type="email" className={inputClass} value={settings.origin_email ?? ''} onChange={(e) => set('origin_email', e.target.value)} />
              </div>
            </div>

            <h3 className="text-sm font-black text-slate-900 pt-4 border-t border-slate-100">{fr('Transporteurs proposés', 'Offered carriers')}</h3>
            <div className="flex flex-wrap gap-3">
              {CARRIERS.map((c) => (
                <label key={c.key} className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${settings.enabled_carriers.includes(c.key) ? 'border-orange-500 bg-orange-50 text-orange-800' : 'border-slate-200 text-slate-600'}`}>
                  <input type="checkbox" checked={settings.enabled_carriers.includes(c.key)} onChange={() => toggleCarrier(c.key)} className="accent-orange-600" />
                  {c.label}
                </label>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              {fr(
                'Un transporteur n’apparaît au client que s’il est aussi connecté dans votre compte Shippo.',
                'A carrier is only shown to customers if it is also connected in your Shippo account.'
              )}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
              <div>
                <label htmlFor="rate-validity" className={labelClass}>{fr('Validité des tarifs (minutes)', 'Rate validity (minutes)')}</label>
                <input id="rate-validity" type="number" min={5} max={1440} required className={inputClass} value={settings.rate_validity_minutes} onChange={(e) => set('rate_validity_minutes', Number(e.target.value))} />
              </div>
              <div>
                <label htmlFor="label-type" className={labelClass}>{fr('Format des étiquettes', 'Label format')}</label>
                <select id="label-type" className={inputClass} value={settings.label_file_type} onChange={(e) => set('label_file_type', e.target.value as ShippingSettings['label_file_type'])}>
                  <option value="PDF">PDF (8.5×11)</option>
                  <option value="PDF_4x6">PDF 4×6</option>
                  <option value="PNG">PNG</option>
                  <option value="ZPLII">ZPL II</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={savingSettings} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs disabled:opacity-50">
                {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {fr('Enregistrer', 'Save')}
              </button>
            </div>
          </form>
        )}

        {/* Boxes */}
        <div className={cardClass}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-black text-slate-900">{fr('Cartons d’expédition', 'Shipping boxes')}</h3>
              <p className="text-[11px] text-slate-500">
                {fr(
                  'Le plus petit carton actif pouvant contenir le poids de la commande est choisi ; sinon la commande est répartie dans plusieurs grands cartons.',
                  'The smallest active box that fits the order weight is used; otherwise the order is split across several of the largest box.'
                )}
              </p>
            </div>
            <button type="button" onClick={() => setDraftBox({ ...NEW_BOX, display_order: boxes.length })} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shrink-0">
              <Plus className="w-4 h-4" />
              {fr('Ajouter', 'Add')}
            </button>
          </div>

          {boxes.length === 0 && !draftBox && (
            <p className="text-xs text-rose-700 font-semibold">
              {fr('Aucun carton : le calcul des frais de livraison est impossible tant qu’il n’y en a pas au moins un actif.', 'No boxes: shipping cannot be quoted until at least one is active.')}
            </p>
          )}

          <div className="divide-y divide-slate-100">
            {boxes.map((box) => (
              <div key={box.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-3">
                  <Box className={`w-5 h-5 ${box.is_active ? 'text-orange-600' : 'text-slate-300'}`} />
                  <div>
                    <span className="font-bold text-slate-900">{box.name}</span>
                    {!box.is_active && <span className="ml-2 text-[10px] font-bold text-slate-400 uppercase">{fr('inactif', 'inactive')}</span>}
                    <span className="block text-slate-500">
                      {box.length}×{box.width}×{box.height} {box.distance_unit} · {fr('max', 'max')} {box.max_weight} {box.weight_unit} · {fr('vide', 'empty')} {box.empty_weight} {box.weight_unit}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setDraftBox(box)} className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50">
                    {fr('Modifier', 'Edit')}
                  </button>
                  <button type="button" onClick={() => handleDeleteBox(box)} aria-label={fr('Supprimer', 'Delete')} className="px-2.5 py-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {draftBox && (
            <form onSubmit={handleSaveBox} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="col-span-2">
                  <label htmlFor="box-name" className={labelClass}>{fr('Nom', 'Name')} *</label>
                  <input id="box-name" required maxLength={80} className={inputClass} value={draftBox.name} onChange={(e) => boxField('name', e.target.value)} />
                </div>
                <div>
                  <label htmlFor="box-dunit" className={labelClass}>{fr('Unité dimensions', 'Size unit')}</label>
                  <select id="box-dunit" className={inputClass} value={draftBox.distance_unit} onChange={(e) => boxField('distance_unit', e.target.value as ShippingBox['distance_unit'])}>
                    <option value="in">in</option>
                    <option value="cm">cm</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="box-wunit" className={labelClass}>{fr('Unité poids', 'Weight unit')}</label>
                  <select id="box-wunit" className={inputClass} value={draftBox.weight_unit} onChange={(e) => boxField('weight_unit', e.target.value as ShippingBox['weight_unit'])}>
                    <option value="lb">lb</option>
                    <option value="oz">oz</option>
                    <option value="kg">kg</option>
                    <option value="g">g</option>
                  </select>
                </div>
                {(['length', 'width', 'height'] as const).map((dim) => (
                  <div key={dim}>
                    <label htmlFor={`box-${dim}`} className={labelClass}>
                      {{ length: fr('Longueur', 'Length'), width: fr('Largeur', 'Width'), height: fr('Hauteur', 'Height') }[dim]} *
                    </label>
                    <input id={`box-${dim}`} type="number" step="0.1" min="0.1" required className={inputClass} value={draftBox[dim]} onChange={(e) => boxField(dim, Number(e.target.value))} />
                  </div>
                ))}
                <div>
                  <label htmlFor="box-max" className={labelClass}>{fr('Poids max (contenu inclus)', 'Max weight (incl. contents)')} *</label>
                  <input id="box-max" type="number" step="0.01" min="0.01" required className={inputClass} value={draftBox.max_weight} onChange={(e) => boxField('max_weight', Number(e.target.value))} />
                </div>
                <div>
                  <label htmlFor="box-empty" className={labelClass}>{fr('Poids carton vide', 'Empty box weight')}</label>
                  <input id="box-empty" type="number" step="0.01" min="0" required className={inputClass} value={draftBox.empty_weight} onChange={(e) => boxField('empty_weight', Number(e.target.value))} />
                </div>
                <div>
                  <label htmlFor="box-order" className={labelClass}>{fr('Ordre', 'Order')}</label>
                  <input id="box-order" type="number" min="0" className={inputClass} value={draftBox.display_order} onChange={(e) => boxField('display_order', Number(e.target.value))} />
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 self-end pb-2">
                  <input type="checkbox" checked={draftBox.is_active} onChange={(e) => boxField('is_active', e.target.checked)} className="accent-orange-600" />
                  {fr('Actif', 'Active')}
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setDraftBox(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white">
                  {fr('Annuler', 'Cancel')}
                </button>
                <button type="submit" disabled={savingBox} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold disabled:opacity-50">
                  {savingBox ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {fr('Enregistrer le carton', 'Save box')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </AdminLayout>
  );
};
