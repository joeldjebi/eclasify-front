import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, tokenStore, type Tokens } from '@/api/client';
import type { Me } from '@/api/types';
import { t } from '@/i18n';
import { notifySuccess } from '@/utils/notify';

interface AuthValue {
  user: Me | null;
  isLoading: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  /** Envoie un code à 6 chiffres par e-mail (connexion ou inscription). */
  requestEmailCode: (email: string) => Promise<{ retryAfterSec?: number }>;
  /**
   * Valide le code. Si le profil est complet, la session s'ouvre aussitôt ; sinon (nouveau compte)
   * elle reste en attente de `completeProfile` pour que l'écran puisse demander prénom et nom.
   */
  verifyEmailCode: (email: string, code: string) => Promise<{ isNew: boolean; profileComplete: boolean }>;
  /** Enregistre prénom et nom puis ouvre la session en attente. */
  completeProfile: (data: { firstName: string; lastName: string }) => Promise<void>;
  logout: () => Promise<void>;
  /** Remplace la session (après un changement de mot de passe) et recharge le profil. */
  replaceSession: (tokens: Tokens) => Promise<void>;
}

interface EmailCodeSession extends Tokens {
  isNew: boolean;
  profileComplete: boolean;
  deletionCancelled?: boolean;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  // État de connexion suivi par React (le stockage seul ne déclenche pas de rendu)
  const [hasSession, setHasSession] = useState(() => Boolean(tokenStore.get()));
  const pendingDeletionCancelled = useRef(false);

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
      if (tokens.deletionCancelled) notifySuccess(t('auth.deletionCancelled'));
    },
    [queryClient],
  );

  const value = useMemo<AuthValue>(
    () => ({
      user: hasSession ? (me.data ?? null) : null,
      isLoading: hasSession && me.isLoading,
      loginWithEmail: async (email, password) =>
        startSession(await api.public<Tokens>('POST', '/auth/login', { email, password })),
      requestEmailCode: (email) =>
        api.public<{ retryAfterSec?: number }>('POST', '/auth/email-code/request', { email }),
      verifyEmailCode: async (email, code) => {
        const res = await api.public<EmailCodeSession>('POST', '/auth/email-code/verify', { email, code });
        if (res.profileComplete) {
          await startSession(res);
        } else {
          // Jetons gardés pour enregistrer le nom ; la session s'ouvre ensuite (completeProfile)
          tokenStore.set({ accessToken: res.accessToken, refreshToken: res.refreshToken });
          pendingDeletionCancelled.current = Boolean(res.deletionCancelled);
        }
        return { isNew: res.isNew, profileComplete: res.profileComplete };
      },
      completeProfile: async ({ firstName, lastName }) => {
        await api.patch('/auth/me', { firstName: firstName.trim(), lastName: lastName.trim() });
        const tokens = tokenStore.get();
        if (!tokens) throw new Error('Session introuvable.');
        await startSession({ ...tokens, deletionCancelled: pendingDeletionCancelled.current });
      },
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
