import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  refreshUser: () => Promise<AuthUser | null>;
  setUser: React.Dispatch<React.SetStateAction<AuthUser | null>>;
  logout: (options?: { deferStateClear?: boolean }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const data = await apiRequest<{ authenticated?: boolean; user: AuthUser | null }>(
        '/api/auth/session'
      );
      setUser(data.user || null);
      return data.user || null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      setLoading(false);
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        refreshUser();
      }
    };
    window.addEventListener('lcap:session-expired', onExpired);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('lcap:session-expired', onExpired);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [refreshUser]);

  const logout = useCallback(async (options?: { deferStateClear?: boolean }) => {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    if (!options?.deferStateClear) {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, setUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
