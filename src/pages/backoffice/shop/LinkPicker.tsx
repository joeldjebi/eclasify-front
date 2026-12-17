import { MultiSelect } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { api } from '@/api/client';
import { useBranches } from '@/api/hooks';
import type { Series, TeachingListPage } from '@/api/types';
import { useT } from '@/i18n';

export type Link = { id: string; title: string };
type Option = { value: string; label: string };

function merge(selected: Link[], found: Option[]): Option[] {
  const map = new Map<string, Option>();
  for (const s of selected) map.set(s.id, { value: s.id, label: s.title });
  for (const o of found) map.set(o.value, o);
  return [...map.values()];
}

/** Enseignements du ministère liés au produit (recherche côté serveur). */
export function TeachingLinkPicker({
  orgId,
  value,
  onChange,
  disabled,
}: {
  orgId: string;
  /** Éléments liés (identifiant et titre : le titre reste affiché même hors des résultats de recherche) */
  value: Link[];
  onChange: (items: Link[]) => void;
  disabled?: boolean;
}) {
  const { t } = useT();
  const [search, setSearch] = useState('');
  const [debounced] = useDebouncedValue(search, 300);
  const list = useQuery({
    queryKey: ['organizations', orgId, 'teachings', 'picker', debounced],
    queryFn: () => api.get<TeachingListPage>(`/organizations/${orgId}/teachings`, { search: debounced || undefined, limit: 25, sort: 'createdAt', order: 'desc' }),
    placeholderData: keepPreviousData,
  });
  const found = (list.data?.items ?? []).map((x) => ({ value: x.id, label: x.title }));
  const data = merge(value, found);
  return (
    <MultiSelect
      label={t('shop.product.teachings')}
      description={t('shop.product.teachingsHelp')}
      placeholder={value.length > 0 ? undefined : t('shop.product.teachingsPlaceholder')}
      data={data}
      value={value.map((v) => v.id)}
      onChange={(ids) => onChange(data.filter((o) => ids.includes(o.value)).map((o) => ({ id: o.value, title: o.label })))}
      searchable
      searchValue={search}
      onSearchChange={setSearch}
      filter={({ options }) => options}
      nothingFoundMessage={list.isFetching ? t('common.loading') : t('shop.product.nothingFound')}
      clearable
      disabled={disabled}
      maxValues={50}
    />
  );
}

/** Séries et podcasts du ministère (toutes branches) liés au produit. */
export function SeriesLinkPicker({
  orgId,
  value,
  onChange,
  disabled,
}: {
  orgId: string;
  value: Link[];
  onChange: (items: Link[]) => void;
  disabled?: boolean;
}) {
  const { t } = useT();
  const branches = useBranches(orgId);
  const lists = useQueries({
    queries: (branches.data ?? []).map((b) => ({
      queryKey: ['branches', b.id, 'series'],
      queryFn: () => api.get<Series[]>(`/branches/${b.id}/series`),
    })),
  });
  const all = useMemo(() => lists.flatMap((l) => l.data ?? []).filter((s) => !s.isDraft), [lists]);
  const found = all.map((s) => ({ value: s.id, label: s.title }));
  const data = merge(value, found);
  return (
    <MultiSelect
      label={t('shop.product.series')}
      description={t('shop.product.seriesHelp')}
      placeholder={value.length > 0 ? undefined : t('shop.product.seriesPlaceholder')}
      data={data}
      value={value.map((v) => v.id)}
      onChange={(ids) => onChange(data.filter((o) => ids.includes(o.value)).map((o) => ({ id: o.value, title: o.label })))}
      searchable
      nothingFoundMessage={t('shop.product.nothingFound')}
      clearable
      disabled={disabled}
      maxValues={50}
    />
  );
}
