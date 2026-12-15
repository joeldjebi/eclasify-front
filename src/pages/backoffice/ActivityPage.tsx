import { Anchor, Text } from '@mantine/core';
import { IconHistory } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router';
import { api } from '@/api/client';
import type { ActivityEntry, Paginated } from '@/api/types';
import { DataTable, type DataTableColumn, FilterSelect, useTableState } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { useOrg } from '@/layouts/OrgContext';
import { formatDateTime, fullName } from '@/utils/format';
import { roleLabels } from '@/utils/labels';
import { hasKey, type TFunction, useT } from '@/i18n';
import type { BranchRole } from '@/api/types';

/** Libellé d'une action tracée (les inconnues s'affichent telles quelles). */
const actionLabel = (t: TFunction, action: string) => {
  const key = `activity.actions.${action.replace(/\./g, '_')}`;
  return hasKey(key) ? t(key) : action;
};

/** Champs des chaînes de diffusion (lives) dans une modification du ministère. */
const CHANNEL_KEYS = ['youtubeChannelUrl', 'facebookPageUrl', 'tiktokUsername'];

const DEFAULT_FILTERS = { entityType: '' };

/** Journal d'activité du ministère (lecture seule, administrateur). */
export function ActivityPage() {
  const { org } = useOrg();
  const { t } = useT();
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS });
  const base = `/o/${org.id}`;
  const query = useQuery({
    queryKey: ['organizations', org.id, 'audit-logs', table.filters, table.page, table.limit],
    queryFn: () =>
      api.get<Paginated<ActivityEntry>>(`/organizations/${org.id}/audit-logs`, {
        entityType: table.filters.entityType || undefined,
        page: table.page,
        limit: table.limit,
      }),
    placeholderData: keepPreviousData,
    enabled: org.isOrgAdmin,
  });

  if (!org.isOrgAdmin) return <Navigate to={base} replace />;

  const target = (e: ActivityEntry) => {
    if (!e.entityLabel) return e.entityType === 'organization' ? null : <Text span c="dimmed">{t('activity.deleted')}</Text>;
    if (e.entityType === 'live' && !e.action.endsWith('.delete'))
      return (
        <Anchor component={Link} to={`${base}/lives`} onClick={(ev) => ev.stopPropagation()}>
          {e.entityLabel}
        </Anchor>
      );
    if (e.entityType === 'teaching' && e.entityId)
      return (
        <Anchor component={Link} to={`${base}/teachings/${e.entityId}`} onClick={(ev) => ev.stopPropagation()}>
          {e.entityLabel}
        </Anchor>
      );
    return <Text span fw={500}>{e.entityLabel}</Text>;
  };

  const detail = (e: ActivityEntry) => {
    const d = e.data ?? {};
    if (typeof d.role === 'string') return roleLabels[d.role as BranchRole] ?? d.role;
    if (typeof d.note === 'string') return t('activity.reason', { reason: d.note });
    if (typeof d.reason === 'string') return t('activity.reason', { reason: d.reason });
    if (typeof d.title === 'string' && e.action.endsWith('.delete')) return t('activity.quoted', { title: d.title });
    if (typeof d.originalName === 'string') return d.originalName;
    if (e.action === 'organization.update' && CHANNEL_KEYS.some((k) => k in d || (Array.isArray(d.fields) && d.fields.includes(k))))
      return t('activity.channels');
    return null;
  };

  const columns: DataTableColumn<ActivityEntry>[] = [
    { key: 'createdAt', header: t('activity.colDate'), width: 190, card: 'subtitle', value: (e) => e.createdAt, render: (e) => formatDateTime(e.createdAt) },
    {
      key: 'action',
      header: t('activity.colAction'),
      card: 'title',
      value: (e) => `${e.actor ? fullName(e.actor) : t('activity.system')} ${actionLabel(t, e.action)} ${e.entityLabel ?? ''}`,
      render: (e) => (
        <Text size="sm">
          <Text span fw={600}>
            {e.actor ? fullName(e.actor) : t('activity.automatic')}
          </Text>{' '}
          {actionLabel(t, e.action)} {target(e)}
        </Text>
      ),
    },
    { key: 'detail', header: t('activity.colDetail'), visibleFrom: 'md', value: (e) => detail(e), render: (e) => <Text size="sm" c="dimmed" lineClamp={2}>{detail(e) ?? '—'}</Text> },
  ];

  return (
    <>
      <PageHeader title={t('activity.title')} description={t('activity.description')} />
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(e) => e.id}
        unit={[t('activity.unitOne'), t('activity.unitOther')]}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        filters={
          <FilterSelect
            label={t('activity.filterAll')}
            value={table.filters.entityType}
            onChange={(v) => table.setFilter('entityType', v)}
            data={[
              { value: 'teaching', label: t('activity.filterTeaching') },
              { value: 'series', label: t('activity.filterSeries') },
              { value: 'live', label: t('activity.filterLive') },
              { value: 'branch', label: t('activity.filterBranch') },
              { value: 'comment', label: t('activity.filterComment') },
              { value: 'testimony', label: t('activity.filterTestimony') },
              { value: 'media', label: t('activity.filterMedia') },
              { value: 'user', label: t('activity.filterUser') },
              { value: 'organization', label: t('activity.filterOrganization') },
            ]}
          />
        }
        empty={{ icon: IconHistory, title: t('activity.emptyTitle'), description: t('activity.emptyDescription') }}
        exportName={t('activity.exportName')}
      />
    </>
  );
}
