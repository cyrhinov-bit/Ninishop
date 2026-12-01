import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../services/supabaseClient';

export interface AdminUser {
  id: string;
  email: string;
  role: 'admin' | 'staff';
  fullName?: string;
}

interface AuthContextType {
  adminUser: AdminUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;

    async function resolveAdmin(userId: string, email: string): Promise<AdminUser | null> {
      const { data, error } = await supabase
        .from('profiles')
        .select('role, full_name')
        .eq('id', userId)
        .maybeSingle();

      if (error || !data) return null;
      if (data.role !== 'admin' && data.role !== 'staff') return null;

      return {
        id: userId,
        email,
        role: data.role as 'admin' | 'staff',
        fullName: data.full_name ?? undefined,
      };
    }

    async function checkSession() {
      try {
        const { data } = await supabase.auth.getSession();
        const sessionUser = data?.session?.user;

        if (sessionUser) {
          const user = await resolveAdmin(sessionUser.id, sessionUser.email || '');
          if (cancelled) return;

          if (user) {
            setAdminUser(user);
          } else {
            await supabase.auth.signOut();
            if (!cancelled) setAdminUser(null);
          }
        }
      } catch (err) {
        console.error('Unable to restore administrator session', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    checkSession();

    const { data: authSubscription } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (cancelled) return;
      if (event === 'SIGNED_OUT' || !session?.user) {
        setAdminUser(null);
        setLoading(false);
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        const user = await resolveAdmin(session.user.id, session.user.email || '');
        if (!cancelled) {
          setAdminUser(user);
          setLoading(false);
        }
      }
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

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, full_name')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profileError || !profile || (profile.role !== 'admin' && profile.role !== 'staff')) {
      await supabase.auth.signOut();
      throw new Error('This account does not have administrator access');
    }

    const user: AdminUser = {
      id: data.user.id,
      email: data.user.email || email,
      role: profile.role as 'admin' | 'staff',
      fullName: profile.full_name ?? undefined,
    };

    setAdminUser(user);
    return true;
  };

  const logout = () => {
    supabase.auth.signOut().catch(() => {});
    setAdminUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        adminUser,
        isAuthenticated: Boolean(adminUser),
        loading,
        login,
        logout,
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
