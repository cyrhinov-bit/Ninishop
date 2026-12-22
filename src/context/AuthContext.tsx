import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../services/supabaseClient';

export type AccountRole = 'admin' | 'staff' | 'customer';

export interface AdminUser {
  id: string;
  email: string;
  role: 'admin' | 'staff';
  fullName?: string;
}

/** Anyone signed in: a shopper (customer) or a staff member. */
export interface AccountUser {
  id: string;
  email: string;
  role: AccountRole;
  fullName?: string;
  phone?: string;
}

interface AuthContextType {
  /** Signed-in user of any role, or null. */
  user: AccountUser | null;
  /** Signed-in staff member, or null. Drives the admin portal. */
  adminUser: AdminUser | null;
  /** True only for admin/staff sessions (admin portal access). */
  isAuthenticated: boolean;
  loading: boolean;
  /** True after the user opened a password-reset link. */
  isPasswordRecovery: boolean;
  /** Admin portal login: refuses accounts without staff access. */
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  /** Customer sign-up. needsConfirmation: an email must be confirmed first. */
  signUp: (email: string, password: string, fullName: string) => Promise<{ needsConfirmation: boolean }>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function loadAccount(authUser: User): Promise<AccountUser> {
  const { data, error } = await supabase
    .from('profiles')
    .select('role, full_name, phone')
    .eq('id', authUser.id)
    .maybeSingle();

  if (error) {
    console.error('Unable to load profile', error.message);
  }

  const role: AccountRole =
    data?.role === 'admin' || data?.role === 'staff' ? data.role : 'customer';

  return {
    id: authUser.id,
    email: authUser.email || '',
    role,
    fullName: data?.full_name ?? undefined,
    phone: data?.phone ?? undefined,
  };
}

const toAdminUser = (account: AccountUser | null): AdminUser | null =>
  account && (account.role === 'admin' || account.role === 'staff')
    ? { id: account.id, email: account.email, role: account.role, fullName: account.fullName }
    : null;

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;

    const applySession = async (authUser: User | null | undefined) => {
      if (!authUser) {
        if (!cancelled) {
          setUser(null);
          setLoading(false);
        }
        return;
      }
      try {
        const account = await loadAccount(authUser);
        if (!cancelled) setUser(account);
      } catch (err) {
        console.error('Unable to restore session', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    // INITIAL_SESSION is emitted on subscribe, so this also restores the
    // session on page load. Supabase calls are deferred out of the callback,
    // as the client recommends, to avoid blocking its internal lock.
    const { data: authSubscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if (event === 'PASSWORD_RECOVERY') setIsPasswordRecovery(true);
      if (event === 'SIGNED_OUT') setIsPasswordRecovery(false);
      setTimeout(() => {
        applySession(session?.user);
      }, 0);
    });

    return () => {
      cancelled = true;
      authSubscription?.subscription?.unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data?.user) {
      throw new Error('Invalid email or password');
    }

    const account = await loadAccount(data.user);
    if (!toAdminUser(account)) {
      await supabase.auth.signOut();
      throw new Error('This account does not have administrator access');
    }

    setUser(account);
    return true;
  };

  const logout = () => {
    supabase.auth.signOut().catch(() => {});
    setUser(null);
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${window.location.origin}/account`,
      },
    });
    if (error) throw error;
    // Without a session, Supabase is waiting for the email confirmation.
    return { needsConfirmation: !data.session };
  };

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (data.user) setUser(await loadAccount(data.user));
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  const requestPasswordReset = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/account/reset-password`,
    });
    if (error) throw error;
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    setIsPasswordRecovery(false);
  };

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) setUser(await loadAccount(data.user));
  }, []);

  const adminUser = toAdminUser(user);

  return (
    <AuthContext.Provider
      value={{
        user,
        adminUser,
        isAuthenticated: Boolean(adminUser),
        loading,
        isPasswordRecovery,
        login,
        logout,
        signUp,
        signIn,
        signOut,
        requestPasswordReset,
        updatePassword,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
