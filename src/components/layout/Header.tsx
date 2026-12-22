import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { 
  ShoppingBag, 
  Globe, 
  Menu, 
  X, 
  Download,
  UserRound,
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import {
  AnnouncementSection,
  StoreAnnouncement,
  storeAnnouncementService,
} from '../../services/storeAnnouncementService';
import dishIcon from '../../../assets/dishes.jpeg';
import marketIcon from '../../../assets/afmark.jpeg';

interface DeferredInstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface HeaderProps {
  onOpenCart?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenCart }) => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { totalItemsCount } = useCart();
  const { user } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<DeferredInstallPrompt | null>(null);
  const [isAppInstalled, setIsAppInstalled] = useState(false);
  const [installMessage, setInstallMessage] = useState('');
  const [announcements, setAnnouncements] = useState<StoreAnnouncement[]>([]);
  const [announcementNow, setAnnouncementNow] = useState(Date.now());
  const [dismissedAnnouncement, setDismissedAnnouncement] = useState<string | null>(null);

  const currentLang = i18n.language.substring(0, 2);
  const isFrench = currentLang === 'fr';
  const announcementSection: AnnouncementSection | undefined =
    location.pathname === '/cuisine'
      ? 'dish'
      : location.pathname === '/produits-alimentaires'
        ? 'food_product'
        : undefined;
  const announcement = announcements.find(
    (item) => item.section === announcementSection
  );
  const announcementMessage = announcement
    ? currentLang === 'fr'
      ? announcement.messageFr || announcement.messageEn || ''
      : announcement.messageEn || announcement.messageFr || ''
    : '';
  const announcementStart = announcement?.startAt ? Date.parse(announcement.startAt) : null;
  const announcementEnd = announcement?.endAt ? Date.parse(announcement.endAt) : null;
  const announcementIsInSchedule =
    (announcementStart === null ||
      (Number.isFinite(announcementStart) && announcementStart <= announcementNow)) &&
    (announcementEnd === null ||
      (Number.isFinite(announcementEnd) && announcementEnd > announcementNow));
  const announcementKey = announcement
    ? [
        announcement.section,
        announcement.messageEn,
        announcement.messageFr,
        announcement.ctaUrl,
        announcement.startAt || '',
        announcement.endAt || '',
      ].join('|')
    : '';
  const showAnnouncement =
    Boolean(announcement?.isEnabled) &&
    Boolean(announcementMessage.trim()) &&
    announcementIsInSchedule &&
    dismissedAnnouncement !== announcementKey;
  const announcementCtaLabel = announcement
    ? currentLang === 'fr'
      ? announcement.ctaLabelFr || announcement.ctaLabelEn
      : announcement.ctaLabelEn || announcement.ctaLabelFr
    : '';
  const announcementCtaUrl = (announcement?.ctaUrl ?? '').trim();
  const isInternalAnnouncementUrl =
    announcementCtaUrl.startsWith('/') && !announcementCtaUrl.startsWith('//');
  const isExternalAnnouncementUrl = /^https?:\/\/\S+$/i.test(announcementCtaUrl);
  const showAnnouncementCta =
    Boolean(announcementCtaLabel) &&
    (isInternalAnnouncementUrl || isExternalAnnouncementUrl);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsAppInstalled(isStandalone);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as DeferredInstallPrompt);
    };
    const handleAppInstalled = () => {
      setIsAppInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  useEffect(() => {
    storeAnnouncementService
      .getAnnouncements()
      .then(setAnnouncements)
      .catch((error) => {
        console.error('Unable to load storefront announcements.', error);
      });
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setAnnouncementNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) {
      const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
      setInstallMessage(
        isIos ? t('nav.install_ios_help') : t('nav.install_browser_help'),
      );
      return;
    }

    const prompt = installPrompt;
    setInstallPrompt(null);
    setInstallMessage('');
    try {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      if (outcome === 'dismissed') {
        setInstallMessage(t('nav.install_dismissed'));
      }
    } catch (error) {
      console.error('Unable to open the PWA installation prompt.', error);
      setInstallMessage(t('nav.install_error'));
    }
  };

  const toggleLanguage = () => {
    const nextLang = currentLang === 'fr' ? 'en' : 'fr';
    i18n.changeLanguage(nextLang);
  };

  return (
    <>
      {showAnnouncement && (
        <div
          role="status"
          aria-live="polite"
          className="relative flex w-full flex-wrap items-center justify-center gap-3 bg-[#102e20] px-10 py-2 text-center text-sm font-semibold text-[#f6c95f]"
        >
          <span className="inline-block max-w-full break-words font-extrabold animate-announcement-pulse">
            {announcementMessage}
          </span>
          {showAnnouncementCta && (
            isInternalAnnouncementUrl ? (
              <Link
                to={announcementCtaUrl}
                className="shrink-0 rounded-lg bg-orange-600 px-3 py-1 text-xs font-bold text-white transition hover:bg-orange-700"
              >
                {announcementCtaLabel}
              </Link>
            ) : (
              <a
                href={announcementCtaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 rounded-lg bg-orange-600 px-3 py-1 text-xs font-bold text-white transition hover:bg-orange-700"
              >
                {announcementCtaLabel}
              </a>
            )
          )}
          <button
            type="button"
            onClick={() => setDismissedAnnouncement(announcementKey)}
            aria-label={currentLang === 'fr' ? 'Fermer l’annonce' : 'Dismiss announcement'}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#f6c95f] transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-cuisine-green-dark transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            
            {/* Logo */}
            <div className="flex items-center space-x-6">
              <Link to="/" className="flex shrink-0 items-center space-x-1.5 sm:space-x-3 group">
                <img
                  src="/acote.png"
                  alt="A Côté Logo"
                  className="w-9 h-9 sm:w-14 sm:h-14 object-contain rounded-xl shadow-md animate-pulse-zoom"
                />
                <div>
                  <span className="whitespace-nowrap text-lg sm:text-2xl leading-tight font-black tracking-tight text-slate-900 group-hover:text-orange-600 transition-colors">
                    A Côté
                  </span>
                  <span className="block whitespace-nowrap text-[10px] font-medium text-orange-500 italic tracking-wide -mt-0.5">
                    No Need To Go Far
                  </span>
                </div>
              </Link>

              {/* Desktop Navigation Links */}
              <nav className="hidden md:flex items-center space-x-1 pl-4 border-l border-slate-200">
                <NavLink
                  to="/cuisine"
                  className={({ isActive }) =>
                    `px-3.5 py-2 text-sm font-semibold rounded-lg transition ${
                      isActive
                        ? 'bg-cuisine-gold-light/30 text-cuisine-green-dark ring-1 ring-cuisine-gold-light'
                        : 'text-slate-700 hover:text-orange-600 hover:bg-slate-50'
                    }`
                  }
                >
                  <span className="flex items-center gap-2">
                    <img src={dishIcon} alt="" aria-hidden="true" className="h-6 w-6 rounded-full object-cover shadow-sm" />
                    {t('nav.cuisine')}
                  </span>
                </NavLink>
                <NavLink
                  to="/produits-alimentaires"
                  className={({ isActive }) =>
                    `px-3.5 py-2 text-sm font-semibold rounded-lg transition ${
                      isActive
                        ? 'bg-orange-50 text-orange-700'
                        : 'text-slate-700 hover:text-orange-600 hover:bg-slate-50'
                    }`
                  }
                >
                  <span className="flex items-center gap-2">
                    <img src={marketIcon} alt="" aria-hidden="true" className="h-6 w-6 rounded-full object-cover shadow-sm" />
                    {t('nav.food_products')}
                  </span>
                </NavLink>
              </nav>
            </div>

            {/* Right Action Icons & Controls */}
            <div className="flex items-center space-x-0.5 sm:space-x-3">
              
              {/* Language Switcher Button (EN / FR) */}
              <button
                onClick={toggleLanguage}
                className="flex h-8 w-8 sm:h-auto sm:w-auto items-center justify-center sm:space-x-1.5 px-0 sm:px-3 py-1.5 rounded-full border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-700 transition"
                title={currentLang === 'fr' ? 'Passer en anglais' : 'Switch to French'}
                aria-label={currentLang === 'fr' ? 'Passer en anglais' : 'Switch to French'}
              >
                <Globe className="hidden sm:block w-3.5 h-3.5 text-slate-500" />
                <span>{currentLang}</span>
              </button>

              {!isAppInstalled && (
                <button
                  onClick={() => { void handleInstallClick(); }}
                  className="inline-flex h-8 w-8 sm:h-auto sm:w-auto items-center justify-center sm:space-x-1.5 px-0 sm:px-3 py-1.5 rounded-full bg-orange-600 text-white hover:bg-orange-700 text-[10px] sm:text-xs font-semibold transition"
                  aria-label={t('nav.install')}
                  title={t('nav.install')}
                >
                  <Download className="w-4 h-4" />
                  <span className="hidden sm:inline">{t('nav.install')}</span>
                </button>
              )}

              {/* Customer Account */}
              <Link
                to={user ? '/account' : '/account/login'}
                className="relative p-2 sm:p-2.5 rounded-full bg-slate-100 hover:bg-orange-50 text-slate-800 hover:text-orange-600 transition"
                title={user ? (isFrench ? 'Mon compte' : 'My account') : (isFrench ? 'Se connecter' : 'Sign in')}
                aria-label={user ? (isFrench ? 'Mon compte' : 'My account') : (isFrench ? 'Se connecter' : 'Sign in')}
              >
                <UserRound className="w-5 h-5" />
                {user && (
                  <span className="absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
                )}
              </Link>

              {/* Cart Button with Count Badge */}
              <button
                onClick={onOpenCart ? onOpenCart : () => navigate('/cart')}
                className="relative p-2 sm:p-2.5 rounded-full bg-slate-100 hover:bg-orange-50 text-slate-800 hover:text-orange-600 transition group"
                title={t('nav.cart')}
                aria-label="View Cart"
              >
                <ShoppingBag className="w-5 h-5 group-hover:scale-105 transition-transform" />
                {totalItemsCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-orange-600 text-white text-[11px] font-extrabold w-5 h-5 rounded-full flex items-center justify-center shadow-sm animate-in fade-in zoom-in">
                    {totalItemsCount}
                  </span>
                )}
              </button>

              {/* Mobile Menu Hamburger */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="p-1.5 sm:p-2 text-slate-600 hover:text-slate-900 md:hidden rounded-lg"
                aria-label="Toggle menu"
              >
                {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        <nav
          aria-label={currentLang === 'fr' ? 'Sections de la boutique' : 'Store sections'}
          className="grid grid-cols-2 gap-2 border-t border-slate-100 px-4 py-2 md:hidden"
        >
          <NavLink
            to="/cuisine"
            onClick={() => setIsMobileMenuOpen(false)}
            className={({ isActive }) =>
              `flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-xl px-2 py-2 text-xs font-bold transition ${
                isActive
                  ? 'bg-cuisine-gold-light/30 text-cuisine-green-dark ring-1 ring-cuisine-gold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`
            }
          >
            <img
              src={dishIcon}
              alt=""
              aria-hidden="true"
              className="h-10 w-10 rounded-full border-2 border-white object-cover shadow-md ring-2 ring-cuisine-gold"
            />
            <span className="whitespace-nowrap">{t('nav.cuisine')}</span>
          </NavLink>
          <NavLink
            to="/produits-alimentaires"
            onClick={() => setIsMobileMenuOpen(false)}
            className={({ isActive }) =>
              `flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-xl px-2 py-2 text-xs font-bold transition ${
                isActive
                  ? 'bg-orange-50 text-orange-700 ring-1 ring-orange-200'
                  : 'text-slate-700 hover:bg-slate-50'
              }`
            }
          >
            <img
              src={marketIcon}
              alt=""
              aria-hidden="true"
              className="h-10 w-10 rounded-full border-2 border-white object-cover shadow-md ring-2 ring-orange-300"
            />
            <span className="whitespace-nowrap">{t('nav.food_products')}</span>
          </NavLink>
        </nav>

        {/* Mobile Navigation Drawer */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3 shadow-lg">
            <Link
              to="/cart"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center justify-between px-3 py-2 text-base font-semibold text-slate-900 hover:bg-slate-50 rounded-lg"
            >
              <span>{t('nav.cart')}</span>
              <span className="bg-orange-100 text-orange-700 text-xs px-2 py-0.5 rounded-full font-bold">
                {totalItemsCount}
              </span>
            </Link>

            <Link
              to={user ? '/account' : '/account/login'}
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center justify-between px-3 py-2 text-base font-semibold text-slate-900 hover:bg-slate-50 rounded-lg"
            >
              <span>{user ? (isFrench ? 'Mon compte' : 'My account') : (isFrench ? 'Se connecter / Créer un compte' : 'Sign in / Create account')}</span>
              <UserRound className="w-4 h-4 text-slate-500" />
            </Link>

            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <Link
                to="/admin/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-xs font-medium text-slate-400 hover:text-slate-600 px-3 py-2"
              >
                {t('nav.admin')}
              </Link>
            </div>
          </div>
        )}
      </header>
      {installMessage && (
        <div
          className="fixed bottom-4 left-4 right-4 z-[60] mx-auto flex max-w-xl items-start justify-between gap-4 rounded-xl border border-orange-200 bg-white p-4 text-sm text-slate-700 shadow-xl"
          role="status"
        >
          <p>{installMessage}</p>
          <button
            type="button"
            onClick={() => setInstallMessage('')}
            className="shrink-0 rounded p-1 text-slate-500 hover:bg-slate-100"
            aria-label={t('common.close')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
};
