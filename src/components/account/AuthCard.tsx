import React from 'react';
import { UserRound } from 'lucide-react';

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/** Shared frame of the customer sign-in, sign-up and password pages. */
export const AuthCard: React.FC<AuthCardProps> = ({ title, subtitle, children, footer }) => (
  <div className="flex-1 flex items-center justify-center px-4 py-12">
    <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center mx-auto">
          <UserRound className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children}
      {footer && <div className="pt-4 border-t border-slate-100 text-center text-sm text-slate-600">{footer}</div>}
    </div>
  </div>
);

export const authInputClass =
  'w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500';

export const authLabelClass = 'block text-xs font-bold text-slate-700 mb-1.5';

export const authPrimaryButtonClass =
  'w-full py-3.5 px-6 rounded-2xl bg-orange-600 hover:bg-orange-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-md transition disabled:opacity-50 disabled:cursor-not-allowed';

export const FormMessage: React.FC<{ tone: 'error' | 'success'; children: React.ReactNode }> = ({
  tone,
  children,
}) => (
  <p
    role={tone === 'error' ? 'alert' : 'status'}
    className={`text-sm font-semibold rounded-xl px-4 py-3 ${
      tone === 'error' ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
    }`}
  >
    {children}
  </p>
);
