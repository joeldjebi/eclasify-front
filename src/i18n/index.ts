/**
 * Traduction de l'interface du back-office des églises (français / anglais).
 *
 * - Les messages sont dans fr.json et en.json, rangés par espace de noms (`common`, `nav`…) ;
 *   une clé s'écrit `espace.sous.cle`. Paramètres : `{name}` ; pluriels : `cle_one` / `cle_other`
 *   (et `cle_zero` si besoin), choisis avec le paramètre `count`.
 * - La console Super Admin reste en français : dans cet espace, la langue est verrouillée sur fr,
 *   ce qui garde aussi en français les composants partagés qu'elle affiche.
 * - Hors composant React (libellés, formats, messages d'erreur), `t()` lit la langue courante ;
 *   dans un composant, `useT()` fait en plus redessiner le composant quand la langue change.
 */
import { createElement, Fragment, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import dayjs from 'dayjs';
import 'dayjs/locale/fr';
import 'dayjs/locale/en';
import { appArea } from '@/area';
import en from './en.json';
import fr from './fr.json';

export const LANGUAGES = ['fr', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];
export type TParams = Record<string, string | number | null | undefined>;

const STORAGE_KEY = 'eclesify.lang';
/** Choix fait avant la connexion, à enregistrer sur le compte dès qu'on le connaît. */
const PENDING_KEY = 'eclesify.lang.pending';

export const isLanguage = (value: unknown): value is Language =>
  typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);

type Messages = { [key: string]: string | Messages };

function flatten(messages: Messages, prefix = '', out: Record<string, string> = {}) {
  for (const [key, value] of Object.entries(messages)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out[path] = value;
    else flatten(value, path, out);
  }
  return out;
}

const dictionaries: Record<Language, Record<string, string>> = {
  fr: flatten(fr as Messages),
  en: flatten(en as Messages),
};

function browserLanguage(): Language | null {
  const tags = typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language]);
  for (const tag of tags) {
    const code = tag?.split('-')[0].toLowerCase();
    if (isLanguage(code)) return code;
  }
  return null;
}

function storedLanguage(): Language | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

// --- État ---------------------------------------------------------------------------------

let preferred: Language = storedLanguage() ?? browserLanguage() ?? 'fr';
/** Console Super Admin : toujours en français. */
let consoleLocked =
  appArea === 'admin' || (appArea === 'all' && typeof window !== 'undefined' && window.location.pathname.startsWith('/admin'));
const listeners = new Set<() => void>();

/** Langue de l'interface affichée (fr dans la console Super Admin). */
export const getLanguage = (): Language => (consoleLocked ? 'fr' : preferred);
/** Langue choisie par l'utilisateur pour le back-office, même pendant qu'il est dans la console. */
export const getPreferredLanguage = (): Language => preferred;
/** Vrai sur le domaine de la console : le choix de la langue n'y est pas proposé. */
export const isConsoleArea = appArea === 'admin';

function applyLanguage() {
  const lang = getLanguage();
  dayjs.locale(lang);
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}
applyLanguage();

function emit(previous: Language) {
  applyLanguage();
  if (previous !== getLanguage()) listeners.forEach((l) => l());
}

export function subscribeLanguage(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Change la langue de l'interface, sans recharger la page.
 * `source: 'user'` garde le choix en local ; `account` vient du compte connecté.
 */
export function setLanguage(lang: Language, source: 'user' | 'account' = 'user') {
  const previous = getLanguage();
  preferred = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
    if (source === 'user') localStorage.setItem(PENDING_KEY, lang);
  } catch {
    // stockage indisponible (navigation privée) : le choix vaut pour la session
  }
  emit(previous);
}

/** Choix fait hors connexion et pas encore enregistré sur le compte. */
export function takePendingLanguage(): Language | null {
  try {
    const value = localStorage.getItem(PENDING_KEY);
    localStorage.removeItem(PENDING_KEY);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

/** Verrouille l'interface en français (console Super Admin) ou rend la main au choix de l'utilisateur. */
export function setConsoleLocked(locked: boolean) {
  if (appArea === 'admin' || consoleLocked === locked) return;
  const previous = getLanguage();
  consoleLocked = locked;
  emit(previous);
}

// --- Traduction ---------------------------------------------------------------------------

const pluralRules: Record<Language, Intl.PluralRules> = {
  fr: new Intl.PluralRules('fr-FR'),
  en: new Intl.PluralRules('en-US'),
};

export const intlLocale = (lang: Language = getLanguage()) => (lang === 'en' ? 'en-US' : 'fr-FR');

function lookup(lang: Language, key: string): string | undefined {
  return dictionaries[lang][key] ?? dictionaries.fr[key];
}

function resolve(lang: Language, key: string, params?: TParams): string {
  const count = params?.count;
  if (typeof count === 'number') {
    const zero = count === 0 ? lookup(lang, `${key}_zero`) : undefined;
    const form = zero ?? lookup(lang, `${key}_${pluralRules[lang].select(count)}`) ?? lookup(lang, `${key}_other`);
    if (form !== undefined) return form;
  }
  const message = lookup(lang, key);
  if (message === undefined) {
    if (import.meta.env.DEV) console.warn(`[i18n] clé manquante : ${key}`);
    return key;
  }
  return message;
}

function interpolate(lang: Language, template: string, params?: TParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null) return match;
    if (name === 'count' && typeof value === 'number') return new Intl.NumberFormat(intlLocale(lang)).format(value);
    return String(value);
  });
}

export type TFunction = (key: string, params?: TParams) => string;
/** Variante qui accepte des éléments React en paramètre (liens, gras…). */
export type RichTFunction = (key: string, values: Record<string, ReactNode>, params?: TParams) => ReactNode;

const makeT =
  (lang: Language): TFunction =>
  (key, params) =>
    interpolate(lang, resolve(lang, key, params), params);

const makeRich =
  (lang: Language): RichTFunction =>
  (key, values, params) => {
    const template = interpolate(lang, resolve(lang, key, params), params);
    const parts = template.split(/\{(\w+)\}/g);
    return createElement(
      Fragment,
      null,
      ...parts.map((part, i) => (i % 2 === 1 ? createElement(Fragment, { key: i }, values[part] ?? `{${part}}`) : part)),
    );
  };

/** Traduction dans la langue courante (hors composant ou dans un calcul ponctuel). */
export const t: TFunction = (key, params) => makeT(getLanguage())(key, params);

/** Vrai si la clé existe (utile pour les libellés facultatifs). */
export const hasKey = (key: string) => dictionaries.fr[key] !== undefined;

/** Langue courante, et redessin du composant quand elle change. */
export function useLanguage(): Language {
  return useSyncExternalStore(subscribeLanguage, getLanguage, getLanguage);
}

/** `const { t, tr, lang } = useT();` */
export function useT() {
  const lang = useLanguage();
  return useMemo(() => ({ t: makeT(lang), tr: makeRich(lang), lang }), [lang]);
}

/**
 * Objet de libellés traduits à la lecture : `labels.KEY` renvoie `t(prefix + '.KEY')`.
 * Garde la forme `Record<K, string>` des tables de libellés existantes.
 */
export function translatedLabels<K extends string>(prefix: string, keys: readonly K[]): Record<K, string> {
  const out = {} as Record<K, string>;
  for (const k of keys) Object.defineProperty(out, k, { enumerable: true, get: () => t(`${prefix}.${k}`) });
  return out;
}

/** Comme `translatedLabels`, pour les tables `{ label, color }`. */
export function translatedBadges<K extends string>(
  prefix: string,
  colors: Record<K, string>,
): Record<K, { label: string; color: string }> {
  const out = {} as Record<K, { label: string; color: string }>;
  for (const k of Object.keys(colors) as K[]) {
    const color = colors[k];
    Object.defineProperty(out, k, {
      enumerable: true,
      get: () => ({ label: t(`${prefix}.${k}`), color }),
    });
  }
  return out;
}

/** Toutes les clés (vérification des traductions). */
export const allKeys = (lang: Language) => Object.keys(dictionaries[lang]);
