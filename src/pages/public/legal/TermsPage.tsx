import React from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, Scale } from 'lucide-react';

export const TermsPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');

  return (
    <div className="max-w-4xl mx-auto px-4 py-12 flex-1 w-full">
      <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-12 shadow-sm space-y-8">
        
        {/* Header */}
        <div className="border-b border-slate-100 pb-6 space-y-2">
          <div className="inline-flex items-center space-x-2 text-xs font-bold text-orange-600 uppercase tracking-wider">
            <Scale className="w-4 h-4" />
            <span>Legal Documentation</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            {isFrench ? 'Conditions Générales de Vente (CGV)' : 'Terms of Service'}
          </h1>
          <p className="text-xs text-slate-400">
            {isFrench ? 'Dernière mise à jour : Novembre 2026' : 'Last updated: November 2026'} • US Market
          </p>
        </div>

        {/* Notice: No online payments */}
        <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 text-xs text-orange-900 leading-relaxed flex items-start space-x-3">
          <ShieldCheck className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block mb-0.5">
              {isFrench ? 'Modèle de Commande Directe WhatsApp sans Paiement en Ligne' : 'Direct WhatsApp Commerce Model'}
            </span>
            <span>
              {isFrench
                ? 'A Côté fonctionne exclusivement selon un processus de commande assistée via WhatsApp. Aucune donnée de carte bancaire n’est collectée, saisie ou traitée sur ce site web.'
                : 'A Côté operates exclusively under an assisted WhatsApp ordering workflow. No credit card information is collected, stored, or processed on this website.'}
            </span>
          </div>
        </div>

        {/* Content sections */}
        <div className="space-y-6 text-sm text-slate-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '1. Objet et Champ d’Application' : '1. Overview and Applicability'}
            </h2>
            <p>
              {isFrench
                ? 'Les présentes Conditions Générales s’appliquent à toutes les commandes passées sur la boutique en ligne A Côté à destination des États-Unis d’Amérique. Tout client passant commande déclare être majeur ou disposer d’une autorisation parentale.'
                : 'These Terms of Service govern all orders placed through the A Côté platform for delivery within the United States. By submitting an order, you represent that you are of legal age to enter into binding agreements.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '2. Tarifs et Devise de Référence' : '2. Currency and Pricing'}
            </h2>
            <p>
              {isFrench
                ? 'Tous les prix des articles sont exprimés en Dollars Américains (USD – $). Les frais de livraison et les éventuelles taxes applicables selon l’État de destination sont calculés et confirmés avec l’administrateur lors de l’échange WhatsApp préalable à l’expédition.'
                : 'All product prices are quoted in United States Dollars (USD – $). Shipping charges and any state-level sales taxes are confirmed directly with our customer support during the WhatsApp review before dispatch.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '3. Processus de Commande via WhatsApp' : '3. WhatsApp Order Confirmation'}
            </h2>
            <p>
              {isFrench
                ? 'Le client sélectionne ses articles, renseigne son adresse de livraison sur le site puis transmet sa commande sur WhatsApp. Une commande n’est considérée comme définitive qu’après validation réciproque des disponibilités de stock par notre équipe commerciale.'
                : 'Customers add items to cart, enter shipping details, and transmit their order via WhatsApp. An order is deemed formally confirmed only upon mutual agreement on item availability and fulfillment timeline.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '4. Disponibilité des Stocks' : '4. Stock and Inventory'}
            </h2>
            <p>
              {isFrench
                ? 'Les offres de produits sont valables tant qu’elles sont visibles sur le catalogue en ligne et dans la limite des stocks disponibles. En cas d’indisponibilité fortuite d’un article, l’acheteur en est immédiatement informé par WhatsApp.'
                : 'Items shown on our catalog are subject to stock availability. In the rare event of inventory discrepancy, customers will be notified immediately via WhatsApp to arrange an exchange or cancellation.'}
            </p>
          </section>
        </div>

      </div>
    </div>
  );
};
