import { useDebouncedCallback } from '@mantine/hooks';
import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

export type SortDirection = 'asc' | 'desc';
export interface SortState {
  key: string;
  direction: SortDirection;
}

interface Options<F extends Record<string, string>> {
  /** Tri initial (ex : { key: 'createdAt', direction: 'desc' }) ; null = ordre de l'API */
  defaultSort?: SortState | null;
  defaultLimit?: number;
  /** Filtres (valeur '' = non filtré), gardés dans l'URL */
  defaultFilters?: F;
  /** Préfixe des paramètres d'URL quand plusieurs tableaux cohabitent sur une page */
  prefix?: string;
  /** Garder l'état dans l'URL (retour arrière, lien partageable). Vrai par défaut. */
  syncUrl?: boolean;
}

export const PAGE_SIZES = [10, 20, 50, 100];

/**
 * État d'un tableau : page, taille de page, tri, recherche (avec délai) et filtres.
 * Gardé dans l'URL (?page=2&sort=title:asc&q=foi&status=PUBLISHED) pour que le
 * bouton « retour » du navigateur ramène exactement à la même vue.
 */
export function useTableState<F extends Record<string, string> = Record<string, string>>(options: Options<F> = {}) {
  const { defaultSort = null, defaultLimit = 20, prefix = '', syncUrl = true } = options;
  const defaultFilters = useMemo(() => options.defaultFilters ?? ({} as F), [options.defaultFilters]);
  const [params, setParams] = useSearchParams();
  const [local, setLocal] = useState<Record<string, string>>({});
  const k = (name: string) => `${prefix}${name}`;

  const read = (name: string): string | null => (syncUrl ? params.get(k(name)) : (local[name] ?? null));

  const write = useCallback(
    (changes: Record<string, string | null>) => {
      if (!syncUrl) {
        setLocal((prev) => {
          const next = { ...prev };
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === '') delete next[key];
            else next[key] = value;
          }
          return next;
        });
        return;
      }
      setParams(
        (p) => {
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === '') p.delete(`${prefix}${key}`);
            else p.set(`${prefix}${key}`, value);
          }
          return p;
        },
        { replace: true },
      );
    },
    [prefix, setParams, syncUrl],
  );

  const page = Math.max(1, Number(read('page')) || 1);
  const limitRaw = Number(read('limit'));
  const limit = PAGE_SIZES.includes(limitRaw) ? limitRaw : defaultLimit;

  const sortRaw = read('sort');
  const sort: SortState | null = sortRaw
    ? (() => {
        const [key, direction] = sortRaw.split(':');
        return key ? { key, direction: direction === 'asc' ? 'asc' : 'desc' } : defaultSort;
      })()
    : defaultSort;

  // La recherche est tapée librement puis envoyée après 350 ms sans frappe
  const [search, setSearchInput] = useState(read('q') ?? '');
  const urlSearch = read('q') ?? '';
  // La page revient à 1 quand la recherche change
  const commitSearch = useDebouncedCallback((value: string) => write({ q: value.trim(), page: null }), 350);
  const setSearch = (value: string) => {
    setSearchInput(value);
    commitSearch(value);
  };

  const filters = Object.fromEntries(
    Object.entries(defaultFilters).map(([name, def]) => [name, read(name) ?? def]),
  ) as F;

  return {
    page,
    limit,
    sort,
    search,
    /** Recherche à envoyer à l'API (après délai) */
    debouncedSearch: urlSearch,
    filters,
    setPage: (p: number) => write({ page: p > 1 ? String(p) : null }),
    setLimit: (l: number) => write({ limit: l === defaultLimit ? null : String(l), page: null }),
    setSort: (s: SortState | null) =>
      write({
        sort: s && (s.key !== defaultSort?.key || s.direction !== defaultSort?.direction) ? `${s.key}:${s.direction}` : null,
        page: null,
      }),
    setSearch,
    setFilter: (name: keyof F & string, value: string) =>
      write({ [name]: value === defaultFilters[name] ? null : value, page: null }),
    /** Plusieurs filtres à la fois (une seule mise à jour de l'URL) */
    setFilters: (values: Partial<F>) =>
      write({
        ...Object.fromEntries(
          Object.entries(values).map(([name, value]) => [name, value === defaultFilters[name] ? null : (value as string)]),
        ),
        page: null,
      }),
    resetFilters: () => {
      setSearchInput('');
      write({
        q: null,
        page: null,
        ...Object.fromEntries(Object.keys(defaultFilters).map((name) => [name, null])),
      });
    },
    /** Paramètres sort/order prêts pour l'API */
    sortParams: sort ? { sort: sort.key, order: sort.direction } : {},
    /** Vrai si un filtre ou une recherche est actif (pour l'état vide) */
    isFiltered: Boolean(urlSearch) || Object.entries(defaultFilters).some(([name, def]) => (read(name) ?? def) !== def),
  };
}

export type TableState = Pick<
  ReturnType<typeof useTableState>,
  'page' | 'limit' | 'sort' | 'search' | 'debouncedSearch' | 'setPage' | 'setLimit' | 'setSort' | 'setSearch' | 'resetFilters' | 'isFiltered'
>;
