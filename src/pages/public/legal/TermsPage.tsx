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

        {/* Notice: secure online payment */}
        <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 text-xs text-orange-900 leading-relaxed flex items-start space-x-3">
          <ShieldCheck className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block mb-0.5">
              {isFrench ? 'Paiement en ligne sécurisé' : 'Secure online payment'}
            </span>
            <span>
              {isFrench
                ? 'Le paiement est traité par Stripe, prestataire certifié PCI-DSS, sur sa page de paiement sécurisée. A Côté ne reçoit ni ne conserve jamais vos numéros de carte bancaire.'
                : 'Payment is processed by Stripe, a PCI-DSS certified provider, on its secure checkout page. A Côté never receives or stores your card numbers.'}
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
                ? 'Tous les prix des articles sont exprimés en Dollars Américains (USD – $), hors taxes. Les frais de livraison sont calculés en temps réel selon le transporteur et le service choisis. Les taxes de vente applicables selon l’adresse de livraison sont calculées automatiquement sur la page de paiement, avant validation.'
                : 'All product prices are quoted in United States Dollars (USD – $), before tax. Shipping charges are calculated in real time for the carrier and service you choose. Applicable sales tax for your shipping address is calculated automatically on the payment page, before you confirm.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '3. Processus de Commande' : '3. Order Process'}
            </h2>
            <p>
              {isFrench
                ? 'Le client sélectionne ses articles, renseigne son adresse de livraison, choisit un mode de livraison puis paie par carte sur la page sécurisée Stripe. La commande est définitive dès la confirmation du paiement ; l’étiquette d’expédition est alors créée et le numéro de suivi est communiqué.'
                : 'Customers add items to cart, enter a shipping address, choose a shipping method and pay by card on Stripe’s secure page. The order is confirmed as soon as payment succeeds; the shipping label is then created and the tracking number is shared.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '4. Disponibilité des Stocks' : '4. Stock and Inventory'}
            </h2>
            <p>
              {isFrench
                ? 'Les offres de produits sont valables tant qu’elles sont visibles sur le catalogue en ligne et dans la limite des stocks disponibles. Le stock est réservé au début du paiement et libéré si le paiement n’aboutit pas. En cas d’indisponibilité fortuite après paiement, l’acheteur est informé par email et remboursé.'
                : 'Items shown on our catalog are subject to stock availability. Stock is reserved when payment starts and released if payment does not complete. In the rare event of an inventory discrepancy after payment, the customer is notified by email and refunded.'}
            </p>
          </section>
        </div>

      </div>
    </div>
  );
};
