import React from 'react';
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
  BarChart3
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

  const navItems = [
    { label: t('admin.dashboard'), path: '/admin', icon: LayoutDashboard },
    { label: t('admin.orders'), path: '/admin/orders', icon: ShoppingBag },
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

      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 border-r border-slate-800">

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
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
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
            className="flex items-center space-x-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <Store className="w-4 h-4" />
            <span>{isFrench ? 'Voir la boutique' : 'View Live Store'}</span>
          </Link>

          <button
            type="button"
            onClick={() => {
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
        <header className="bg-white border-b border-slate-200 px-8 py-5 flex items-center justify-between sticky top-0 z-20">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
            )}
          </div>

          <div className="flex items-center space-x-3">
            {actionButton}
          </div>
        </header>

        {/* Content body */}
        <main className="p-8 flex-1">
          {children}
        </main>

      </div>

    </div>
  );
};
