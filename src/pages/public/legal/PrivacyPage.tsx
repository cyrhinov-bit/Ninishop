import React from 'react';
import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';

export const PrivacyPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');

  return (
    <div className="max-w-4xl mx-auto px-4 py-12 flex-1 w-full">
      <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-12 shadow-sm space-y-8">
        
        {/* Header */}
        <div className="border-b border-slate-100 pb-6 space-y-2">
          <div className="inline-flex items-center space-x-2 text-xs font-bold text-orange-600 uppercase tracking-wider">
            <Lock className="w-4 h-4" />
            <span>Privacy & Data Protection</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            {isFrench ? 'Politique de Confidentialité' : 'Privacy Policy'}
          </h1>
          <p className="text-xs text-slate-400">
            {isFrench ? 'Protection rigoureuse de vos données personnelles' : 'Commitment to safeguarding customer personal information'}
          </p>
        </div>

        {/* Content sections */}
        <div className="space-y-6 text-sm text-slate-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '1. Données Collectées' : '1. Information We Collect'}
            </h2>
            <p>
              {isFrench
                ? 'Nous collectons uniquement les informations strictement nécessaires à la livraison de vos colis : Nom, Prénom, Numéro de téléphone (exigé par les transporteurs), Adresse email (confirmation et suivi de commande), et Adresse postale aux États-Unis. L’adresse est transmise à notre prestataire d’expédition (Shippo) et au transporteur choisi uniquement pour livrer votre colis.'
                : 'We collect only the information strictly necessary to process and ship your packages: First Name, Last Name, Phone Number (required by carriers), Email (order confirmation and tracking), and US Postal Shipping Address. Your address is shared with our shipping provider (Shippo) and the selected carrier solely to deliver your package.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '2. Données Bancaires' : '2. Payment Data'}
            </h2>
            <p>
              {isFrench
                ? 'Les paiements sont traités par Stripe, certifié PCI-DSS. Vos numéros de carte et codes CVV sont saisis sur la page sécurisée de Stripe et ne transitent jamais par nos serveurs. Nous conservons seulement le statut du paiement, son montant et sa référence Stripe.'
                : 'Payments are processed by Stripe, a PCI-DSS certified provider. Card numbers and security codes are entered on Stripe’s secure page and never pass through our servers. We only keep the payment status, amount and Stripe reference.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '3. Utilisation des Données' : '3. Use of Information'}
            </h2>
            <p>
              {isFrench
                ? 'Vos coordonnées sont réservées à l’expédition des commandes par nos transporteurs partenaires et aux communications de suivi directes par notre service client.'
                : 'Your contact details are solely utilized to prepare shipping labels with authorized carriers and provide direct customer service communications.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '4. Vos Droits' : '4. Your Rights'}
            </h2>
            <p>
              {isFrench
                ? 'Vous pouvez à tout moment demander la modification ou la suppression de vos données personnelles en contactant notre équipe à support@ninishop.com.'
                : 'You may request modification or deletion of your stored records at any time by contacting our support team at support@ninishop.com.'}
            </p>
          </section>
        </div>

      </div>
    </div>
  );
};
