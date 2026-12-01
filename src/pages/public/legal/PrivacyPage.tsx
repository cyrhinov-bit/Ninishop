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
                ? 'Nous collectons uniquement les informations strictement nécessaires à la livraison de vos colis : Nom, Prénom, Numéro de téléphone (pour WhatsApp), Adresse email (optionnelle), et Adresse postale aux États-Unis.'
                : 'We collect only the information strictly necessary to process and ship your packages: First Name, Last Name, WhatsApp Phone Number, Email (optional), and US Postal Shipping Address.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {isFrench ? '2. Absence Totale de Données Bancaires' : '2. Zero Payment Data Collection'}
            </h2>
            <p>
              {isFrench
                ? 'A Côté ne collecte, ne stocke et ne transmet aucun numéro de carte de crédit, compte bancaire ou code CVV sur ses serveurs. Aucun système de paiement automatisé n’est relié à notre base de données.'
                : 'A Côté never collects, stores, or processes credit card numbers, bank credentials, or security codes on our infrastructure. No online payment gateways are integrated.'}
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
