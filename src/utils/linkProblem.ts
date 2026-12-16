import { ApiError } from '@/api/client';

export type LinkProblemKind = 'expired' | 'used' | 'replaced' | 'invalid';

/** Type de problème d'un lien à usage unique, d'après le code d'erreur de l'API. */
export function linkProblemKind(error: unknown): LinkProblemKind | null {
  if (!(error instanceof ApiError)) return null;
  const code = (error.body?.errorCode ?? error.body?.code) as string | undefined;
  switch (code) {
    case 'TOKEN_EXPIRED':
      return 'expired';
    case 'TOKEN_USED':
      return 'used';
    case 'TOKEN_REPLACED':
      return 'replaced';
    case 'TOKEN_INVALID':
      return 'invalid';
    default:
      return null;
  }
}
