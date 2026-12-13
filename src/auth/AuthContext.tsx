import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, tokenStore, type Tokens } from '@/api/client';
import type { Me } from '@/api/types';
import { notifySuccess } from '@/utils/notify';

interface AuthValue {
  user: Me | null;
  isLoading: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  requestOtp: (country: string, phone: string) => Promise<{ phone: string }>;
  verifyOtp: (country: string, phone: string, code: string) => Promise<void>;
  register: (data: { email: string; password: string; firstName: string; lastName: string }) => Promise<void>;
  logout: () => Promise<void>;
  /** Remplace la session (après un changement de mot de passe) et recharge le profil. */
  replaceSession: (tokens: Tokens) => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  // État de connexion suivi par React (le stockage seul ne déclenche pas de rendu)
  const [hasSession, setHasSession] = useState(() => Boolean(tokenStore.get()));

  const me = useQuery({
    queryKey: ['me'],
    queryFn: () => api.get<Me>('/auth/me'),
    enabled: hasSession,
    retry: false,
    staleTime: 5 * 60_000,
  });

  // Session expirée ou déconnexion : on vide le cache
  useEffect(() => {
    const onLogout = () => {
      setHasSession(false);
      queryClient.clear();
    };
    window.addEventListener('eclesify:logout', onLogout);
    return () => window.removeEventListener('eclesify:logout', onLogout);
  }, [queryClient]);

  const startSession = useCallback(
    async (tokens: Tokens & { deletionCancelled?: boolean }) => {
      tokenStore.set({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken });
      setHasSession(true);
      await queryClient.fetchQuery({ queryKey: ['me'], queryFn: () => api.get<Me>('/auth/me') });
      // Reconnexion pendant le délai de grâce : la suppression programmée du compte est annulée
      if (tokens.deletionCancelled) notifySuccess('Bon retour ! La suppression de votre compte a été annulée.');
    },
    [queryClient],
  );

  const value = useMemo<AuthValue>(
    () => ({
      user: hasSession ? (me.data ?? null) : null,
      isLoading: hasSession && me.isLoading,
      loginWithEmail: async (email, password) =>
        startSession(await api.public<Tokens>('POST', '/auth/login', { email, password })),
      requestOtp: (country, phone) =>
        api.public<{ phone: string }>('POST', '/auth/otp/request', { country, phone }),
      verifyOtp: async (country, phone, code) =>
        startSession(await api.public<Tokens>('POST', '/auth/otp/verify', { country, phone, code })),
      register: async (data) => startSession(await api.public<Tokens>('POST', '/auth/register', data)),
      replaceSession: startSession,
      logout: async () => {
        const tokens = tokenStore.get();
        if (tokens) {
          await api.public('POST', '/auth/logout', { refreshToken: tokens.refreshToken }).catch(() => undefined);
        }
        tokenStore.clear();
      },
    }),
    [hasSession, me.data, me.isLoading, startSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// oxlint-disable-next-line react/only-export-components
export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}
