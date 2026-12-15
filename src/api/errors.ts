// Messages d'erreur montrés dans le back-office et la console Super Admin (langue de
// l'interface : voir src/i18n).
//
// Règle d'Eclesify : jamais de message technique ni alarmant. L'API renvoie déjà des
// phrases françaises rassurantes ; ce module les reprend et couvre le reste (hors ligne,
// réponse vide, message anglais). Le détail technique part dans la console du navigateur.

import { getLanguage, t } from '@/i18n';

/** Statut utilisé pour une requête restée sans réponse (hors ligne). */
export const OFFLINE_STATUS = 0;
export const offlineMessage = () => t('errors.offline');
const serverMessage = () => t('errors.server');
const genericMessage = () => t('errors.generic');

/** Message par défaut selon le statut HTTP (0 : pas de réponse du serveur). */
export function statusMessage(status: number): string {
  if (status === OFFLINE_STATUS) return offlineMessage();
  if (status >= 500) {
    return status === 503 ? t('errors.maintenance') : serverMessage();
  }
  switch (status) {
    case 400:
    case 422:
      return t('errors.invalid');
    case 401:
      return t('errors.unauthorized');
    case 403:
      return t('errors.forbidden');
    case 404:
      return t('errors.notFound');
    case 408:
      return t('errors.timeout');
    case 409:
      return t('errors.conflict');
    case 413:
      return t('errors.tooLarge');
    case 415:
      return t('errors.unsupported');
    case 429:
      return t('errors.tooMany');
    default:
      return genericMessage();
  }
}

const TECHNICAL =
  /\b(the|is|are|not|must|should|cannot|failed|fetch|expected|error|exception|unexpected|resource|found|unauthorized|forbidden|request|entity|internal|server|validation|json|property|token|network|timeout|undefined|null)\b|Error:|Exception|Prisma|ECONN|SQL|^Erreur \d+/i;

/** Marqueurs techniques sûrs, quelle que soit la langue (et messages par défaut de NestJS). */
const STRONGLY_TECHNICAL =
  /Exception|Prisma|ECONN|SQL|Error:|^Erreur \d+|Failed to fetch|NetworkError|Load failed|^Cannot (GET|POST|PUT|PATCH|DELETE)\b|\b(must be an?|should not exist|should not be empty)\b|^(Bad Request|Not Found|Unauthorized|Forbidden( resource)?|Internal Server Error|Too Many Requests|Conflict|Payload Too Large)$/i;

/**
 * Vrai si un message n'est pas fait pour être lu par un utilisateur. En anglais, l'API envoie
 * des phrases rédigées pour les utilisateurs : seuls les marqueurs techniques sûrs comptent.
 */
export function looksTechnical(message: string): boolean {
  if (STRONGLY_TECHNICAL.test(message)) return true;
  if (getLanguage() === 'en') return false;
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
  if (error instanceof TypeError) return offlineMessage();
  if (error instanceof Error && error.message && !looksTechnical(error.message)) return error.message;
  if (typeof error === 'string' && error && !looksTechnical(error)) return error;
  return genericMessage();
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
