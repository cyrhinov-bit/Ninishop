import React from 'react';
import { useTranslation } from 'react-i18next';
import { RotateCcw } from 'lucide-react';

export const ReturnsPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');

  return (
    <div className="max-w-4xl mx-auto px-4 py-12 flex-1 w-full">
      <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-12 shadow-sm space-y-8">
        
        {/* Header */}
        <div className="border-b border-slate-100 pb-6 space-y-2">
          <div className="inline-flex items-center space-x-2 text-xs font-bold text-orange-600 uppercase tracking-wider">
            <RotateCcw className="w-4 h-4" />
            <span>Customer Satisfaction</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            {isFrench ? 'Politique de Retours & Échanges' : 'Return and Refund Policy'}
          </h1>
          <p className="text-xs text-slate-400">
            {isFrench ? 'Procédure simple et transparente' : 'Clear and straightforward return process'}
          </p>
        </div>

        {/* Content sections */}
        <div className="space-y-6 text-sm text-slate-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '1. Délai de Rétractation de 14 Jours' : '1. 14-Day Return Window'}
            </h2>
            <p>
              {isFrench
                ? 'Vous disposez d’un délai de 14 jours calendaires à compter de la date de réception de votre commande pour demander un retour ou un échange de taille.'
                : 'Customers have 14 calendar days from delivery date to request an exchange, replacement, or return.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '2. Conditions d’Acceptation' : '2. Item Condition Requirements'}
            </h2>
            <p>
              {isFrench
                ? 'Pour être éligible à un retour, l’article doit être neuf, non porté, non lavé et dans son emballage d’origine avec toutes ses étiquettes attachées.'
                : 'To qualify for return or exchange, items must be in brand new, unworn, unwashed condition with original tags and packaging intact.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '3. Demande de Retour' : '3. Starting a Return'}
            </h2>
            <p>
              {isFrench
                ? 'Pour initier un retour, contactez notre service client par email en indiquant votre numéro de commande (#NINI-XXXXXX) et une photo de l’article. Nous vous communiquerons les instructions de renvoi.'
                : 'To start a return, email our customer service with your order number (#NINI-XXXXXX) and a photo of the item. We will send you return shipping instructions.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '4. Modalités de Remboursement et d’Avoir' : '4. Refund & Store Credit Terms'}
            </h2>
            <p>
              {isFrench
                ? 'Après réception et vérification de l’article, le remboursement est effectué sur le moyen de paiement utilisé lors de la commande, via Stripe. Le délai d’apparition sur votre relevé dépend de votre banque (généralement 5 à 10 jours ouvrés).'
                : 'Once the item is received and inspected, the refund is issued to the original payment method through Stripe. It usually appears on your statement within 5 to 10 business days, depending on your bank.'}
            </p>
          </section>
        </div>

      </div>
    </div>
  );
};
