import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  ShoppingBag,
  Layers,
  FolderTree,
  Image as ImageIcon,
  Sliders,
  Users,
  Settings,
  LogOut,
  Store,
  ChevronRight,
  Tag,
  FileText,
  BarChart3,
  Menu,
  X,
  Truck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface AdminLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  actionButton?: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  children,
  title,
  subtitle,
  actionButton,
}) => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const isFrench = i18n.language.startsWith('fr');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navItems = [
    { label: t('admin.dashboard'), path: '/admin', icon: LayoutDashboard },
    { label: t('admin.orders'), path: '/admin/orders', icon: ShoppingBag },
    { label: isFrench ? 'Expéditions' : 'Shipping', path: '/admin/shipping', icon: Truck },
    { label: isFrench ? 'Gestion de Contenu' : 'Content Overview', path: '/admin/content', icon: FileText },
    { label: t('admin.products'), path: '/admin/products', icon: Layers },
    { label: t('admin.categories'), path: '/admin/categories', icon: FolderTree },
    { label: t('admin.slides'), path: '/admin/content/slides', icon: Sliders },
    { label: t('admin.images'), path: '/admin/content/images', icon: ImageIcon },
    { label: t('admin.promotions'), path: '/admin/promotions', icon: Tag },
    { label: t('admin.customers'), path: '/admin/customers', icon: Users },
    { label: t('admin.analytics'), path: '/admin/analytics', icon: BarChart3 },
    { label: t('admin.settings'), path: '/admin/settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen flex bg-slate-100 text-slate-900">

      {isMobileMenuOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-slate-950/50 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
          aria-label={isFrench ? 'Fermer le menu' : 'Close menu'}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-900 text-slate-300 transition-transform duration-200 md:sticky md:top-0 md:z-auto md:h-screen md:translate-x-0 ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >

        {/* Brand Header */}
        <div className="p-6 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <img
              src="/acote.png"
              alt="A Côté Logo"
              className="w-8 h-8 object-contain rounded-lg shadow-sm"
            />
            <div>
              <span className="font-black text-lg tracking-tight text-white block">A Côté</span>
              <span className="text-[10px] font-bold text-orange-400 uppercase tracking-widest block -mt-1">
                Admin Panel
              </span>
            </div>
          </div>
          <button
            type="button"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white md:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label={isFrench ? 'Fermer le menu' : 'Close menu'}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Menu */}
        <nav id="admin-navigation" className="flex-1 p-4 space-y-1 overflow-y-auto">
          <div className="px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
            {isFrench ? 'Gestion du Site' : 'Store Management'}
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              location.pathname === item.path ||
              (item.path !== '/admin' && location.pathname.startsWith(`${item.path}/`));

            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${isActive
                    ? 'bg-orange-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
              >
                <div className="flex items-center space-x-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </div>
                {isActive && <ChevronRight className="w-3.5 h-3.5" />}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Actions */}
        <div className="p-4 border-t border-slate-800 space-y-2">
          <Link
            to="/"
            target="_blank"
            onClick={() => setIsMobileMenuOpen(false)}
            className="flex items-center space-x-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <Store className="w-4 h-4" />
            <span>{isFrench ? 'Voir la boutique' : 'View Live Store'}</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              setIsMobileMenuOpen(false);
              logout();
              navigate('/admin/login');
            }}
            className="w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:text-rose-300 hover:bg-rose-950/30 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('admin.logout')}</span>
          </button>
        </div>

      </aside>

      {/* Main Administrative Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">

        {/* Top Header Bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 md:hidden"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label={isFrench ? 'Ouvrir le menu' : 'Open menu'}
              aria-expanded={isMobileMenuOpen}
              aria-controls="admin-navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg font-black tracking-tight text-slate-900 sm:text-2xl">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center space-x-2 sm:space-x-3">
            {actionButton}
          </div>
        </header>

        {/* Content body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>

      </div>

    </div>
  );
};
