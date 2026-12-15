import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { getPreferredLanguage, isLanguage, setLanguage, subscribeLanguage, takePendingLanguage } from '@/i18n';
import { saveAccountLanguage } from './account';

/** Racines des requêtes dont la réponse dépend de la langue (données de référence traduites par l'API). */
const LANGUAGE_DEPENDENT_QUERIES = new Set(['themes', 'needs', 'countries', 'catalog', 'testimonies']);

/**
 * Accorde la langue de l'interface et le compte :
 * - à la connexion, un choix fait sur l'écran de connexion est enregistré sur le compte ;
 *   sinon la langue du compte s'applique (à défaut, celle du navigateur, puis fr) ;
 * - à chaque changement de langue, les requêtes qui en dépendent sont rechargées.
 */
export function I18nSync() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const userId = user?.id;
  const accountLocale = user?.locale;

  useEffect(() => {
    if (!userId) return;
    const pending = takePendingLanguage();
    if (pending) {
      if (pending !== accountLocale) void saveAccountLanguage(queryClient, pending);
    } else if (isLanguage(accountLocale) && accountLocale !== getPreferredLanguage()) {
      setLanguage(accountLocale, 'account');
    }
  }, [userId, accountLocale, queryClient]);

  useEffect(
    () =>
      subscribeLanguage(() => {
        void queryClient.invalidateQueries({
          predicate: (q) => LANGUAGE_DEPENDENT_QUERIES.has(String(q.queryKey[0])),
        });
      }),
    [queryClient],
  );

  return null;
}
