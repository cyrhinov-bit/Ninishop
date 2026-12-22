import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CreditCard,
  UserRound,
  ShieldCheck,
  Truck,
  RotateCcw,
  Lock
} from 'lucide-react';

export const Footer: React.FC = () => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');

  return (
    <footer className="bg-slate-900 text-slate-300 border-t border-slate-800">
      {/* Value Proposition Highlights */}
      <div className="border-b border-slate-800 py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="flex items-start space-x-3">
            <div className="p-2.5 rounded-xl bg-slate-800 text-orange-400">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">
                {isFrench ? 'Livraison Partout aux USA' : 'Nationwide US Shipping'}
              </h4>
              <p className="text-xs text-slate-400 mt-1">
                {isFrench ? 'Expédition rapide et soignée de vos articles' : 'Fast and reliable delivery across all US states'}
              </p>
            </div>
          </div>

          <div className="flex items-start space-x-3">
            <div className="p-2.5 rounded-xl bg-slate-800 text-emerald-400">
              <CreditCard className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">
                {isFrench ? 'Paiement Sécurisé' : 'Secure Checkout'}
              </h4>
              <p className="text-xs text-slate-400 mt-1">
                {isFrench ? 'Carte bancaire via Stripe, suivi UPS, USPS et FedEx' : 'Card payment by Stripe, UPS, USPS and FedEx tracking'}
              </p>
            </div>
          </div>

          <div className="flex items-start space-x-3">
            <div className="p-2.5 rounded-xl bg-slate-800 text-amber-400">
              <RotateCcw className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">
                {isFrench ? 'Retours & Échanges Faciles' : 'Easy Returns & Support'}
              </h4>
              <p className="text-xs text-slate-400 mt-1">
                {isFrench ? 'Assistance réactive en cas de besoin' : 'Dedicated care for seamless customer satisfaction'}
              </p>
            </div>
          </div>

          <div className="flex items-start space-x-3">
            <div className="p-2.5 rounded-xl bg-slate-800 text-blue-400">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">
                {isFrench ? 'Qualité Certifiée' : 'Curated Quality'}
              </h4>
              <p className="text-xs text-slate-400 mt-1">
                {isFrench ? 'Sélection rigoureuse des meilleurs produits' : 'Every item checked before packing and shipping'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">

          {/* Brand Info */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2.5">
              <img
                src="/acote.png"
                alt="A Côté Logo"
                className="w-9 h-9 object-contain rounded-xl shadow-sm"
              />
              <span className="text-2xl font-black text-white tracking-tight">A Côté</span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              {isFrench
                ? 'Votre boutique e-commerce moderne pour les États-Unis. Paiement sécurisé et livraison suivie.'
                : 'Your modern curated e-commerce store for the United States. Secure payment and tracked delivery.'}
            </p>
            <div className="pt-2 text-xs text-slate-500 font-mono">
              Base Currency: USD ($)
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              {isFrench ? 'Catalogue' : 'Catalog'}
            </h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <Link to="/cuisine" className="hover:text-white transition">
                  {isFrench ? 'Cuisine' : 'Dishes'}
                </Link>
              </li>
              <li>
                <Link to="/produits-alimentaires" className="hover:text-white transition">
                  {isFrench ? 'Marché Africain' : 'African Market'}
                </Link>
              </li>
            </ul>
          </div>

          {/* Customer Service & Legal */}
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              {isFrench ? 'Informations Légales' : 'Policies & Legal'}
            </h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <Link to="/terms" className="hover:text-white transition">
                  {isFrench ? 'Conditions Générales' : 'Terms of Service'}
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-white transition">
                  {isFrench ? 'Politique de Confidentialité' : 'Privacy Policy'}
                </Link>
              </li>
              <li>
                <Link to="/returns" className="hover:text-white transition">
                  {isFrench ? 'Politique de Retour' : 'Returns & Refunds'}
                </Link>
              </li>
              <li>
                <Link to="/shipping" className="hover:text-white transition">
                  {isFrench ? 'Informations de Livraison' : 'Shipping Policy'}
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Support */}
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              {isFrench ? 'Mon Compte' : 'My Account'}
            </h3>
            <p className="text-sm text-slate-400 mb-4">
              {isFrench
                ? 'Retrouvez vos commandes, suivez vos colis et gérez vos adresses.'
                : 'Find your orders, track your packages and manage your addresses.'}
            </p>
            <Link
              to="/account"
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-semibold text-sm transition shadow-sm"
            >
              <UserRound className="w-4 h-4" />
              <span>{isFrench ? 'Suivre ma commande' : 'Track my order'}</span>
            </Link>
          </div>

        </div>

        {/* Bottom Credits & Admin Entry Link */}
        <div className="mt-12 pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <div>
            © {new Date().getFullYear()} A Côté. All rights reserved. Designed for the US Market.
          </div>
          <div className="flex items-center space-x-4">
            <span className="flex items-center space-x-1">
              <Lock className="w-3 h-3 text-slate-600" />
              <span>{isFrench ? 'Paiement sécurisé par Stripe' : 'Secure payments by Stripe'}</span>
            </span>
            <Link to="/admin/login" className="hover:text-slate-300 transition underline">
              Admin Portal
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
