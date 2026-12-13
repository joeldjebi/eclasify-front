// Messages d'erreur montrés dans le back-office et la console Super Admin.
//
// Règle d'Eclesify : jamais de message technique ni alarmant. L'API renvoie déjà des
// phrases françaises rassurantes ; ce module les reprend et couvre le reste (hors ligne,
// réponse vide, message anglais). Le détail technique part dans la console du navigateur.

export const OFFLINE_MESSAGE =
  'Vous semblez hors connexion. Vérifiez votre réseau, vos données ne sont pas perdues.';
export const SERVER_MESSAGE = 'Petit contretemps de notre côté. Réessayez dans un instant.';
export const GENERIC_MESSAGE = 'Ça n’a pas fonctionné cette fois-ci. Réessayez dans un instant.';

/** Message par défaut selon le statut HTTP (0 : pas de réponse du serveur). */
export function statusMessage(status: number): string {
  if (status === 0) return OFFLINE_MESSAGE;
  if (status >= 500) {
    return status === 503 ? 'Eclesify fait une courte pause. Réessayez dans un instant.' : SERVER_MESSAGE;
  }
  switch (status) {
    case 400:
    case 422:
      return 'Certaines informations sont à vérifier. Corrigez-les puis réessayez.';
    case 401:
      return 'Pour continuer, reconnectez-vous en un instant.';
    case 403:
      return 'Cet espace ne vous est pas encore ouvert. Rapprochez-vous de votre responsable si besoin.';
    case 404:
      return 'Ce contenu n’est plus disponible. Actualisez la page pour voir la dernière version.';
    case 408:
      return 'La connexion a pris un peu trop de temps. Réessayez dans un instant.';
    case 409:
      return 'Cet élément existe déjà. Essayez avec un autre nom ou actualisez la page.';
    case 413:
      return 'Ce fichier est un peu lourd. Essayez une version plus légère.';
    case 415:
      return 'Ce format n’est pas pris en charge. Essayez avec un autre fichier.';
    case 429:
      return 'Doucement 🙂 Patientez quelques secondes avant de réessayer.';
    default:
      return GENERIC_MESSAGE;
  }
}

const TECHNICAL =
  /\b(the|is|are|not|must|should|cannot|failed|fetch|expected|error|exception|unexpected|resource|found|unauthorized|forbidden|request|entity|internal|server|validation|json|property|token|network|timeout|undefined|null)\b|Error:|Exception|Prisma|ECONN|SQL|^Erreur \d+/i;

/** Vrai si un message n'est pas fait pour être lu par un utilisateur. */
export function looksTechnical(message: string): boolean {
  if (/Exception|Prisma|ECONN|SQL|Error:|^Erreur \d+|Failed to fetch|NetworkError|Load failed/i.test(message)) return true;
  return /^[\x20-\x7E]*$/.test(message) && TECHNICAL.test(message);
}

/**
 * Message à afficher pour une réponse d'erreur de l'API : celui du serveur (déjà rédigé
 * pour les utilisateurs) s'il est présentable, sinon le message du statut.
 */
export function friendlyApiMessage(status: number, serverMessage?: unknown): string {
  const raw = Array.isArray(serverMessage) ? serverMessage.join(' ') : typeof serverMessage === 'string' ? serverMessage : '';
  if (status >= 500 || !raw.trim() || looksTechnical(raw)) return statusMessage(status);
  return raw.trim();
}

/** Message à afficher pour n'importe quelle erreur attrapée dans l'interface. */
export function friendlyError(error: unknown): string {
  if (error && typeof error === 'object' && 'status' in error && typeof (error as { status: unknown }).status === 'number') {
    const { status, message } = error as { status: number; message?: string };
    return friendlyApiMessage(status, message);
  }
  // fetch hors ligne : « TypeError: Failed to fetch » / « Load failed »
  if (error instanceof TypeError) return OFFLINE_MESSAGE;
  if (error instanceof Error && error.message && !looksTechnical(error.message)) return error.message;
  if (typeof error === 'string' && error && !looksTechnical(error)) return error;
  return GENERIC_MESSAGE;
}

/** Détail technique, réservé au développement (jamais affiché en production). */
export function technicalDetails(error: unknown): string | null {
  if (!import.meta.env.DEV || !error) return null;
  const e = error as { status?: number; body?: Record<string, unknown>; raw?: string; message?: string };
  const parts = [
    e.status !== undefined ? `HTTP ${e.status}` : null,
    typeof e.body?.errorCode === 'string' ? e.body.errorCode : null,
    typeof e.body?.requestId === 'string' ? `rid ${e.body.requestId}` : null,
    e.raw ?? (error instanceof Error ? `${error.name}: ${error.message}` : String(error)),
  ].filter(Boolean);
  return parts.join(' · ');
}
