import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { 
  ShoppingBag, 
  Search, 
  Globe, 
  Menu, 
  X, 
  Download,
  MessageCircle,
  ShieldCheck
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useStoreSettings } from '../../hooks/useStoreSettings';
import { cleanPhoneNumber } from '../../utils/currency';

interface DeferredInstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface HeaderProps {
  onOpenCart?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenCart }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { totalItemsCount } = useCart();
  const { settings } = useStoreSettings();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<DeferredInstallPrompt | null>(null);
  const [isAppInstalled, setIsAppInstalled] = useState(false);
  const [installMessage, setInstallMessage] = useState('');

  const currentLang = i18n.language.substring(0, 2);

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

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      setIsSearchOpen(false);
    }
  };

  return (
    <>
      {/* Top Banner Notice: US Market & Direct WhatsApp Ordering */}
      <div className="bg-slate-900 text-slate-300 text-xs py-1.5 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>
              {currentLang === 'fr' 
                ? '🇺🇸 Boutique USA • Commandes directes WhatsApp sans paiement en ligne' 
                : '🇺🇸 US Store • Direct WhatsApp Ordering • No online payment needed'}
            </span>
          </div>
          <div className="hidden md:flex items-center space-x-4 text-slate-400">
            <span className="flex items-center space-x-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>100% Verified Quality</span>
            </span>
            <span>USD ($)</span>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            
            {/* Logo */}
            <div className="flex items-center space-x-6">
              <Link to="/" className="flex shrink-0 items-center space-x-2 sm:space-x-3 group">
                <img
                  src="/acote.png"
                  alt="A Côté Logo"
                  className="w-10 h-10 sm:w-14 sm:h-14 object-contain rounded-xl shadow-md animate-pulse-zoom"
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
                <a
                  href="#catalog-section"
                  className="px-3.5 py-2 text-sm font-semibold text-slate-700 hover:text-orange-600 hover:bg-slate-50 rounded-lg transition"
                >
                  {t('nav.all_products')}
                </a>
              </nav>
            </div>

            {/* Right Action Icons & Controls */}
            <div className="flex items-center space-x-1 sm:space-x-3">
              
              {/* Search Toggle / Desktop Search Bar */}
              <div className="relative">
                {isSearchOpen ? (
                  <form onSubmit={handleSearchSubmit} className="flex items-center">
                    <input
                      type="text"
                      autoFocus
                      placeholder={currentLang === 'fr' ? 'Rechercher un produit...' : 'Search products...'}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-48 sm:w-64 pl-9 pr-8 py-1.5 text-sm rounded-full border border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200 bg-white"
                    />
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                    <button
                      type="button"
                      onClick={() => setIsSearchOpen(false)}
                      className="absolute right-2.5 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <button
                    onClick={() => setIsSearchOpen(true)}
                    className="p-1.5 sm:p-2 text-slate-600 hover:text-orange-600 hover:bg-slate-100 rounded-full transition"
                    title={t('nav.search')}
                  >
                    <Search className="w-5 h-5" />
                  </button>
                )}
              </div>

              {/* Language Switcher Button (EN / FR) */}
              <button
                onClick={toggleLanguage}
                className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-full border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-700 transition"
                title={currentLang === 'fr' ? 'Passer en anglais' : 'Switch to French'}
              >
                <Globe className="w-3.5 h-3.5 text-slate-500" />
                <span>{currentLang}</span>
              </button>

              {!isAppInstalled && (
                <button
                  onClick={() => { void handleInstallClick(); }}
                  className="hidden md:inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-orange-600 text-white hover:bg-orange-700 text-xs font-semibold transition"
                  aria-label={t('nav.install')}
                >
                  <Download className="w-4 h-4" />
                  <span>{t('nav.install')}</span>
                </button>
              )}

              {/* WhatsApp Quick Link */}
              <a
                href={`https://wa.me/${cleanPhoneNumber(settings.whatsappNumber)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden lg:inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold border border-emerald-200 transition"
              >
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                <span>WhatsApp</span>
              </a>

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

        {/* Mobile Navigation Drawer */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3 shadow-lg">
            <a
              href="#catalog-section"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block px-3 py-2 text-base font-semibold text-slate-900 hover:bg-slate-50 rounded-lg"
            >
              {t('nav.all_products')}
            </a>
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

            {!isAppInstalled && (
              <button
                onClick={() => {
                  void handleInstallClick();
                  setIsMobileMenuOpen(false);
                }}
                className="flex w-full items-center space-x-2 px-3 py-2 text-base font-semibold text-orange-700 hover:bg-orange-50 rounded-lg"
              >
                <Download className="w-4 h-4" />
                <span>{t('nav.install_app')}</span>
              </button>
            )}

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <button
                onClick={toggleLanguage}
                className="flex items-center space-x-2 text-sm font-semibold text-slate-700 px-3 py-2"
              >
                <Globe className="w-4 h-4 text-slate-500" />
                <span>{currentLang === 'fr' ? 'Langue: Français' : 'Language: English'}</span>
              </button>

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
