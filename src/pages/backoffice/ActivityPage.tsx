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
import type { BranchRole } from '@/api/types';

/** Libellés des actions tracées (les inconnues s'affichent telles quelles). */
const ACTION_LABELS: Record<string, string> = {
  'organization.create': 'a inscrit le ministère',
  'organization.update': 'a modifié les paramètres du ministère',
  'organization.verification': 'a changé le statut de vérification (Eclesify)',
  'organization.admin_update': 'a modifié le ministère (Eclesify)',
  'branch.create': 'a créé la branche',
  'branch.update': 'a modifié la branche',
  'branch_role.create': 'a ajouté un membre à',
  'branch_role.delete': 'a retiré un membre de',
  'teaching.create': 'a créé le brouillon',
  'teaching.submit': 'a envoyé pour validation',
  'teaching.publish': 'a publié',
  'teaching.approve': 'a validé',
  'teaching.reject': 'a refusé',
  'teaching.archive': 'a archivé',
  'teaching.comments_enable': 'a autorisé les commentaires sur',
  'teaching.comments_disable': 'a désactivé les commentaires sur',
  'series.create': 'a créé la série',
  'series.update': 'a modifié la série',
  'series.delete': 'a supprimé la série',
  'series.reorder': 'a réordonné les épisodes de',
  'live.create': 'a ajouté le live',
  'live.update': 'a modifié le live',
  'live.start': 'a lancé le live',
  'live.end': 'a terminé le live',
  'live.delete': 'a retiré le live',
  'live.admin_end': 'a terminé le live (Eclesify)',
  'live.admin_hide': 'a masqué le live (Eclesify)',
  'live.admin_unhide': 'a réaffiché le live (Eclesify)',
  'live.approve': 'a validé le live (Eclesify)',
  'live.reject': 'a refusé le live (Eclesify)',
  'organization.live_trust_grant': 'a autorisé vos lives sans validation (Eclesify)',
  'organization.live_trust_revoke': 'a rétabli la validation de vos lives (Eclesify)',
  'comment.hide': 'a masqué un commentaire',
  'comment.unhide': 'a réaffiché un commentaire',
  'comment.pin': 'a épinglé un commentaire',
  'comment.unpin': 'a désépinglé un commentaire',
  'comment.dismiss': 'a ignoré les signalements d’un commentaire',
  'comment.delete': 'a supprimé un commentaire',
  'comment.auto_hide': 'Commentaire masqué automatiquement (3 signalements)',
  'testimony.approve': 'a publié un témoignage',
  'testimony.reject': 'a refusé un témoignage',
  'testimony.admin_hide': 'Témoignage masqué par l’équipe Eclesify',
  'testimony.admin_unhide': 'Témoignage réaffiché par l’équipe Eclesify',
  'testimony.auto_hide': 'Témoignage masqué automatiquement (3 signalements)',
  'preacher.profile.update': 'a modifié la présentation de',
  'media.retry': 'a relancé la préparation du fichier',
  'media.delete': 'a supprimé le fichier',
};

/** Champs des chaînes de diffusion (lives) dans une modification du ministère. */
const CHANNEL_KEYS = ['youtubeChannelUrl', 'facebookPageUrl', 'tiktokUsername'];

const DEFAULT_FILTERS = { entityType: '' };

/** Journal d'activité du ministère (lecture seule, administrateur). */
export function ActivityPage() {
  const { org } = useOrg();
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
    if (!e.entityLabel) return e.entityType === 'organization' ? null : <Text span c="dimmed">(élément supprimé)</Text>;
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
    if (typeof d.note === 'string') return `Motif : ${d.note}`;
    if (typeof d.reason === 'string') return `Motif : ${d.reason}`;
    if (typeof d.title === 'string' && e.action.endsWith('.delete')) return `« ${d.title} »`;
    if (typeof d.originalName === 'string') return d.originalName;
    if (e.action === 'organization.update' && CHANNEL_KEYS.some((k) => k in d || (Array.isArray(d.fields) && d.fields.includes(k))))
      return 'Chaînes de diffusion (YouTube, Facebook, TikTok)';
    return null;
  };

  const columns: DataTableColumn<ActivityEntry>[] = [
    { key: 'createdAt', header: 'Date', width: 190, card: 'subtitle', value: (e) => e.createdAt, render: (e) => formatDateTime(e.createdAt) },
    {
      key: 'action',
      header: 'Action',
      card: 'title',
      value: (e) => `${e.actor ? fullName(e.actor) : 'Système'} ${ACTION_LABELS[e.action] ?? e.action} ${e.entityLabel ?? ''}`,
      render: (e) => (
        <Text size="sm">
          <Text span fw={600}>
            {e.actor ? fullName(e.actor) : 'Automatique'}
          </Text>{' '}
          {ACTION_LABELS[e.action] ?? e.action} {target(e)}
        </Text>
      ),
    },
    { key: 'detail', header: 'Détail', visibleFrom: 'md', value: (e) => detail(e), render: (e) => <Text size="sm" c="dimmed" lineClamp={2}>{detail(e) ?? '—'}</Text> },
  ];

  return (
    <>
      <PageHeader title="Journal d’activité" description="Qui a fait quoi dans votre ministère : publications, validations, équipe, modération." />
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(e) => e.id}
        unit={['action', 'actions']}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        filters={
          <FilterSelect
            label="Tout"
            value={table.filters.entityType}
            onChange={(v) => table.setFilter('entityType', v)}
            data={[
              { value: 'teaching', label: 'Enseignements' },
              { value: 'series', label: 'Séries' },
              { value: 'live', label: 'Lives' },
              { value: 'branch', label: 'Branches et équipe' },
              { value: 'comment', label: 'Commentaires' },
              { value: 'testimony', label: 'Témoignages' },
              { value: 'media', label: 'Fichiers' },
              { value: 'user', label: 'Prédicateurs' },
              { value: 'organization', label: 'Ministère' },
            ]}
          />
        }
        empty={{ icon: IconHistory, title: 'Aucune activité', description: 'Les actions de votre équipe apparaîtront ici.' }}
        exportName="journal-activite"
      />
    </>
  );
}
