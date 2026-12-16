// Client HTTP de l'API Eclesify : jetons, renouvellement de session, erreurs lisibles.

import { getLanguage, t } from '@/i18n';
import { friendlyApiMessage, offlineMessage } from './errors';

const API_URL = import.meta.env.VITE_API_URL ?? '/api/v1';
const STORAGE_KEY = 'eclesify.tokens';

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export class ApiError extends Error {
  readonly status: number;
  /** Corps JSON de l'erreur (ex : `code`, `organizations`, `retryAfterSec`) */
  readonly body?: Record<string, unknown>;
  constructor(status: number, message: string, body?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

export const tokenStore = {
  get(): Tokens | null {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  },
  set(tokens: Tokens) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
  },
  clear() {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event('eclesify:logout'));
  },
};

type Query = Record<string, string | number | boolean | undefined | null>;

interface RequestOptions {
  body?: unknown;
  query?: Query;
  form?: FormData;
  auth?: boolean;
  /** Délai maximal (ms) avant d'abandonner : la requête échoue alors avec le statut 408. */
  timeoutMs?: number;
}

const isTimeout = (error: unknown) =>
  error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError');

function buildUrl(path: string, query?: Query) {
  const url = `${API_URL}${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

async function toError(res: Response): Promise<ApiError> {
  let body: Record<string, unknown> | undefined;
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    // réponse sans corps JSON
  }
  // Message rassurant de l'API (ex : « Patientez 42 s… »), sinon message selon le statut ;
  // le détail technique reste dans la console du navigateur.
  const message = friendlyApiMessage(res.status, body?.message);
  if (res.status >= 500 || message !== body?.message) {
    console.warn(`[API] ${res.status} ${res.url}`, body ?? '(sans corps)');
  }
  return new ApiError(res.status, message, body);
}

// Un seul renouvellement à la fois, partagé par les requêtes concurrentes
let refreshing: Promise<boolean> | null = null;

/**
 * L'API répond dans la langue de l'interface (messages d'erreur, noms des thèmes, besoins et
 * pays) : celle choisie dans le back-office, toujours le français dans la console Super Admin.
 */
const languageHeader = () => ({ 'Accept-Language': getLanguage() });

function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    const tokens = tokenStore.get();
    if (!tokens) return false;
    const res = await fetch(buildUrl('/auth/refresh'), {
      method: 'POST',
      headers: { ...languageHeader(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: tokens.refreshToken }),
    });
    if (!res.ok) return false;
    tokenStore.set((await res.json()) as Tokens);
    return true;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function request<T>(
  method: string,
  path: string,
  options: RequestOptions = {},
  retried = false,
): Promise<T> {
  const headers: Record<string, string> = languageHeader();
  const tokens = tokenStore.get();
  if (options.auth !== false && tokens) {
    headers.Authorization = `Bearer ${tokens.accessToken}`;
  }
  let body: BodyInit | undefined;
  if (options.form) {
    body = options.form;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  const signal = options.timeoutMs ? AbortSignal.timeout(options.timeoutMs) : undefined;
  let res: Response;
  try {
    res = await fetch(buildUrl(path, options.query), { method, headers, body, signal });
  } catch (error) {
    if (isTimeout(error)) {
      console.warn(`[API] ${method} ${path} : délai dépassé (${options.timeoutMs} ms)`);
      throw new ApiError(408, t('errors.timeout'));
    }
    // Pas de réponse du serveur (hors ligne, serveur injoignable)
    console.warn(`[API] ${method} ${path} : pas de réponse`, error);
    throw new ApiError(0, offlineMessage());
  }

  if (res.status === 401 && tokens && options.auth !== false && !retried) {
    if (await refreshSession()) return request<T>(method, path, options, true);
    tokenStore.clear();
  }
  try {
    if (!res.ok) throw await toError(res);
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  } catch (error) {
    // Le délai couvre aussi la lecture de la réponse
    if (isTimeout(error)) throw new ApiError(408, t('errors.timeout'));
    throw error;
  }
}

export interface UploadProgress {
  loaded: number;
  total: number;
  /** 0 à 100 */
  percent: number;
  /** Secondes restantes estimées (null au tout début) */
  remainingSec: number | null;
}

/**
 * Envoi d'un fichier avec suivi de la progression (XMLHttpRequest : fetch ne donne pas
 * l'avancement de l'envoi). Renouvelle la session une fois si le jeton a expiré.
 */
function uploadWithProgress<T>(
  path: string,
  form: FormData,
  onProgress: (p: UploadProgress) => void,
  signal?: AbortSignal,
  retried = false,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const started = Date.now();
    xhr.open('POST', buildUrl(path));
    xhr.setRequestHeader('Accept-Language', getLanguage());
    const tokens = tokenStore.get();
    if (tokens) xhr.setRequestHeader('Authorization', `Bearer ${tokens.accessToken}`);
    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      const elapsed = (Date.now() - started) / 1000;
      const speed = elapsed > 0.5 ? e.loaded / elapsed : 0;
      onProgress({
        loaded: e.loaded,
        total: e.total,
        percent: Math.round((e.loaded * 100) / e.total),
        remainingSec: speed > 0 ? Math.max(0, Math.round((e.total - e.loaded) / speed)) : null,
      });
    };
    xhr.onload = async () => {
      if (xhr.status === 401 && tokens && !retried) {
        if (await refreshSession()) {
          uploadWithProgress<T>(path, form, onProgress, signal, true).then(resolve, reject);
          return;
        }
        tokenStore.clear();
      }
      const res = new Response(xhr.responseText || null, { status: xhr.status });
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(await toError(res));
        return;
      }
      resolve((xhr.responseText ? JSON.parse(xhr.responseText) : undefined) as T);
    };
    xhr.onerror = () => reject(new ApiError(0, offlineMessage()));
    xhr.onabort = () => reject(new ApiError(0, t('errors.uploadCancelled')));
    signal?.addEventListener('abort', () => xhr.abort());
    xhr.send(form);
  });
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, { query }),
  post: <T>(path: string, body?: unknown, options?: { timeoutMs?: number }) =>
    request<T>('POST', path, { body, timeoutMs: options?.timeoutMs }),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { body }),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, { body }),
  delete: <T>(path: string, body?: unknown) => request<T>('DELETE', path, { body }),
  upload: <T>(path: string, form: FormData) => request<T>('POST', path, { form }),
  /** Envoi avec barre de progression */
  uploadWithProgress,
  /** Appel sans jeton (connexion, inscription). */
  public: <T>(method: string, path: string, body?: unknown) =>
    request<T>(method, path, { body, auth: false }),
};
