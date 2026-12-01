import React from 'react';
import { useTranslation } from 'react-i18next';
import { Truck, Clock, ShieldCheck } from 'lucide-react';

export const ShippingPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');

  return (
    <div className="max-w-4xl mx-auto px-4 py-12 flex-1 w-full">
      <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-12 shadow-sm space-y-8">
        
        {/* Header */}
        <div className="border-b border-slate-100 pb-6 space-y-2">
          <div className="inline-flex items-center space-x-2 text-xs font-bold text-orange-600 uppercase tracking-wider">
            <Truck className="w-4 h-4" />
            <span>US Nationwide Delivery</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            {isFrench ? 'Politique et Délais de Livraison' : 'Shipping and Delivery Policy'}
          </h1>
          <p className="text-xs text-slate-400">
            {isFrench ? 'Expédition soignée sur tout le territoire américain' : 'Fast and reliable shipping across the United States'}
          </p>
        </div>

        {/* Highlight cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-1">
            <Clock className="w-6 h-6 text-orange-600 mx-auto mb-2" />
            <span className="font-bold text-slate-900 text-xs block">
              {isFrench ? 'Préparation Rapide' : 'Fast Processing'}
            </span>
            <span className="text-[11px] text-slate-500">24 – 48 Hours</span>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-1">
            <Truck className="w-6 h-6 text-emerald-600 mx-auto mb-2" />
            <span className="font-bold text-slate-900 text-xs block">
              {isFrench ? 'Délai Moyen' : 'Standard Delivery'}
            </span>
            <span className="text-[11px] text-slate-500">3 – 5 Business Days</span>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-1">
            <ShieldCheck className="w-6 h-6 text-blue-600 mx-auto mb-2" />
            <span className="font-bold text-slate-900 text-xs block">
              {isFrench ? 'Numéro de Suivi' : 'Tracking Number'}
            </span>
            <span className="text-[11px] text-slate-500">USPS / UPS / FedEx</span>
          </div>
        </div>

        {/* Content sections */}
        <div className="space-y-6 text-sm text-slate-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '1. Zones Desservies' : '1. Geographic Coverage'}
            </h2>
            <p>
              {isFrench
                ? 'A Côté livre sur l’ensemble des 50 États américains ainsi que le District de Columbia (Washington D.C.). Les livraisons vers Hawaii et l’Alaska peuvent nécessiter un délai supplémentaire de 2 à 3 jours ouvrés.'
                : 'A Côté delivers across all 50 US States and Washington D.C. Shipments to Hawaii and Alaska may require 2 to 3 additional business days.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '2. Transporteurs Partenaires' : '2. Logistics Carriers'}
            </h2>
            <p>
              {isFrench
                ? 'Nos colis sont confiés aux transporteurs de premier plan (United States Postal Service - USPS, UPS ou FedEx) garantissant un suivi en temps réel dès la prise en charge.'
                : 'Packages are handled by leading national carriers including USPS, UPS, and FedEx, ensuring end-to-end tracking from dispatch to doorstep.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '3. Transmission du Suivi de Colis' : '3. Tracking Updates via WhatsApp'}
            </h2>
            <p>
              {isFrench
                ? 'Dès l’expédition de votre commande par notre équipe, vous recevez votre numéro de suivi directement par WhatsApp ou par email.'
                : 'As soon as your package leaves our facility, tracking information will be transmitted directly to your WhatsApp hotline.'}
            </p>
          </section>
        </div>

      </div>
    </div>
  );
};
