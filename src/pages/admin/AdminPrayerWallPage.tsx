import { Badge, Button, Card, Group, Pagination, SimpleGrid, Skeleton, Stack, Text } from '@mantine/core';
import { IconEye, IconEyeOff, IconHeartHandshake, IconPray } from '@tabler/icons-react';
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/client';
import { type AdminPendingWallPage, type AdminPendingWallPost, type AdminPrayerStats, type AdminWallPage, type AdminWallPost, PRAYER_KEY } from '@/api/prayer';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { StatCard } from '@/components/StatCard';
import { ReasonModal } from '@/components/testimonies/ReasonModal';
import { DataTable, type DataTableColumn, FilterChips, useTableState } from '@/components/DataTable';
import { formatDate } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';

const REJECT_REASONS = ['Propos irrespectueux ou inappropriés', 'Informations personnelles sur un tiers', 'Message commercial ou hors sujet'] as const;

const HIDE_REASONS = ['Propos irrespectueux ou inappropriés', 'Informations personnelles sur un tiers', 'Message commercial ou hors sujet'] as const;

/**
 * Super Admin : statistiques globales des prières et file de modération du mur de prière.
 * Les demandes privées ne sont jamais visibles ici : seulement des chiffres et le texte public du mur.
 */
export function AdminPrayerWallPage() {
  const queryClient = useQueryClient();
  const [chosen, setChosen] = useState<'pending' | 'hidden' | 'all' | null>(null);
  const [page, setPage] = useState(1);
  const [hiding, setHiding] = useState<AdminWallPost | null>(null);

  const stats = useQuery({ queryKey: [PRAYER_KEY, 'admin-stats'], queryFn: () => api.get<AdminPrayerStats>('/admin/prayer/stats') });
  const pendingCount = stats.data?.wallPendingIntercessors ?? 0;
  const scope = chosen ?? (pendingCount > 0 ? 'pending' : 'hidden');
  const [rejecting, setRejecting] = useState<AdminPendingWallPost | null>(null);
  const pendingTable = useTableState({ syncUrl: false });
  const pending = useInfiniteQuery({
    queryKey: [PRAYER_KEY, 'admin-wall-pending'],
    queryFn: ({ pageParam }) => api.get<AdminPendingWallPage>('/admin/prayer-wall/pending', { cursor: pageParam, limit: 50 }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: scope === 'pending',
  });
  const pendingItems = pending.data?.pages.flatMap((p) => p.items) ?? [];
  const pendingTotal = pending.data?.pages[0]?.total ?? pendingCount;
  const moderate = useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: 'approve' | 'reject'; reason?: string }) =>
      api.patch(`/admin/prayer-wall/${id}/moderation`, { action, reason }),
    onSuccess: async (_r, v) => {
      notifySuccess(v.action === 'approve' ? 'Publication publiée sur le mur.' : 'Publication refusée.');
      setRejecting(null);
      await queryClient.invalidateQueries({ queryKey: [PRAYER_KEY] });
    },
    onError: notifyError,
  });
  const pendingColumns: DataTableColumn<AdminPendingWallPost>[] = [
    { key: 'text', header: 'Résumé public', card: 'title', value: (p) => p.text, render: (p) => <Text size="sm" lineClamp={3} maw={460} style={{ whiteSpace: 'pre-wrap' }}>{p.text}</Text> },
    { key: 'author', header: 'Auteur', value: (p) => (p.anonymous ? 'Anonyme' : p.displayName), render: (p) => <Text size="sm">{p.anonymous ? 'Anonyme' : p.displayName}</Text> },
    { key: 'country', header: 'Pays', visibleFrom: 'md', value: (p) => p.countryName ?? '', render: (p) => <Text size="sm">{p.countryName ?? '—'}</Text> },
    { key: 'intercessors', header: 'Intercesseurs', numeric: true, value: (p) => p.intercessorsCount, render: (p) => <Text size="sm" ta="right">{p.intercessorsCount}</Text> },
    { key: 'createdAt', header: 'Date', card: 'subtitle', value: (p) => p.createdAt, render: (p) => <Text size="sm">{formatDate(p.createdAt)}</Text> },
  ];

  const list = useQuery({
    queryKey: [PRAYER_KEY, 'admin-wall', scope, page],
    queryFn: () => api.get<AdminWallPage>('/admin/prayer-wall', { scope, page, limit: 10 }),
    enabled: scope !== 'pending',
    placeholderData: keepPreviousData,
  });

  const visibility = useMutation({
    mutationFn: ({ id, hidden, reason }: { id: string; hidden: boolean; reason?: string }) =>
      api.patch(`/admin/prayer-wall/${id}/visibility`, { hidden, reason }),
    onSuccess: async (_r, v) => {
      notifySuccess(v.hidden ? 'Publication masquée.' : 'Publication réaffichée.');
      setHiding(null);
      await queryClient.invalidateQueries({ queryKey: [PRAYER_KEY] });
    },
    onError: notifyError,
  });

  const s = stats.data;
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / 10));

  return (
    <>
      <PageHeader
        title="Mur de prière"
        description="Chaque église valide les publications de son mur ; celles confiées aux intercesseurs (sans église) sont validées par vous. Après 3 signalements, une publication est masquée et arrive ici. Vous ne voyez que le texte public : jamais le contenu des demandes privées."
      />
      {s && (
        <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }} mb="xl">
          <StatCard label="Demandes de prière" value={s.requests.total} caption={`${s.requests.last7Days} cette semaine`} icon={IconPray} />
          <StatCard label="Portées en prière" value={s.requests.prayedTimes} caption={`${s.requests.byStatus.ANSWERED} exaucée(s)`} icon={IconHeartHandshake} />
          <StatCard label="Signalées comme abusives" value={s.requests.reportedAsAbusive} caption={`${s.requests.churchesConcerned} église(s) concernée(s)`} icon={IconEyeOff} />
          <StatCard label="Mur : à valider" value={pendingCount} caption="Confiées aux intercesseurs" icon={IconHeartHandshake} />
          <StatCard label="Mur : publications masquées" value={s.wall.hidden} caption={`${s.wall.prayers} « Je prie » au total`} icon={IconEye} />
        </SimpleGrid>
      )}
      {s && (
        <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }} mb="xl">
          <StatCard label="Demandes envoyées aux intercesseurs" value={s.requests.sentToIntercessors} caption="Sur le total des demandes" icon={IconPray} />
          <StatCard
            label="Intercesseurs"
            value={s.intercessors.total}
            caption={`${s.intercessors.byStatus.PENDING} en attente · ${s.intercessors.byStatus.VERIFIED} validé(s) · ${s.intercessors.byStatus.REJECTED} refusé(s) · ${s.intercessors.byStatus.SUSPENDED} suspendu(s)`}
            icon={IconHeartHandshake}
          />
          <StatCard label="Engagements actifs" value={s.intercessors.activeCommitments} caption={`${s.intercessors.checkIns} pointage(s) au total`} icon={IconPray} />
          <StatCard label="Intercesseurs signalés" value={s.intercessors.reports} caption="Signalements reçus" icon={IconEyeOff} />
          <StatCard
            label="Témoignages d’exaucement"
            value={s.prayerTestimonies.total}
            caption={`${s.prayerTestimonies.byStatus.PENDING} en attente · ${s.prayerTestimonies.byStatus.APPROVED} publié(s) · ${s.prayerTestimonies.privateOnly} privé(s) · ${s.prayerTestimonies.hidden} masqué(s)`}
            icon={IconHeartHandshake}
          />
          <StatCard label="Témoignages signalés" value={s.prayerTestimonies.reports} caption="Signalements en attente" icon={IconEyeOff} />
          <StatCard label="Sanctions actives" value={s.requests.activePenalties} caption="Fidèles bloqués après suppression d’un sujet porté" icon={IconEyeOff} />
        </SimpleGrid>
      )}

      <Group mb="md">
        <FilterChips
          label="Publications"
          value={scope}
          onChange={(v) => {
            setChosen(v as 'pending' | 'hidden' | 'all');
            setPage(1);
          }}
          options={[
            { value: 'pending', label: 'À valider', count: pendingCount },
            { value: 'hidden', label: 'Signalées (masquées)', count: list.data?.counts.hidden },
            { value: 'all', label: 'Toutes les publiées' },
          ]}
        />
      </Group>

      {scope === 'pending' ? (
        <>
          <Text size="sm" c="dimmed" mb="sm">
            Vous ne voyez que le résumé public rédigé par le fidèle pour le mur, jamais le contenu de sa demande de prière.
          </Text>
          <DataTable
            mode="client"
            columns={pendingColumns}
            data={pendingItems}
            rowKey={(p) => p.id}
            rowLabel={(p) => p.displayName}
            unit={['publication', 'publications']}
            state={pendingTable}
            loading={pending.isLoading}
            fetching={pending.isFetching}
            error={pending.error}
            onRetry={() => void pending.refetch()}
            rowActions={(p) => [
              { label: 'Publier', icon: IconEye, onClick: () => moderate.mutate({ id: p.id, action: 'approve' }) },
              { label: 'Refuser', icon: IconEyeOff, onClick: () => setRejecting(p) },
            ]}
            empty={{ icon: IconHeartHandshake, title: 'Aucune publication à valider', description: 'Les publications confiées aux intercesseurs apparaîtront ici.' }}
          />
          {pending.hasNextPage && (
            <Group justify="center" mt="md">
              <Button variant="default" loading={pending.isFetchingNextPage} onClick={() => void pending.fetchNextPage()}>
                Afficher plus ({pendingItems.length} sur {pendingTotal})
              </Button>
            </Group>
          )}
        </>
      ) : list.isLoading ? (
        <Skeleton height={160} radius="xl" />
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : (list.data?.items.length ?? 0) === 0 ? (
        <EmptyState icon={IconHeartHandshake} title={scope === 'hidden' ? 'Aucune publication à examiner' : 'Aucune publication'} description="Les publications signalées plusieurs fois apparaîtront ici." />
      ) : (
        <Stack gap="md" maw={820}>
          {list.data?.items.map((p) => (
            <Card key={p.id} withBorder radius="xl" p="lg">
              <Group justify="space-between" mb="xs" wrap="wrap">
                <Group gap="xs">
                  <Text fw={700}>{p.displayName}</Text>
                  <Text size="sm" c="dimmed">
                    · {p.organization ? p.organization.name : `Confiée aux intercesseurs${p.intercessorsCount != null ? ` (${p.intercessorsCount})` : ''}`} · {formatDate(p.createdAt)}
                  </Text>
                </Group>
                <Group gap={6}>
                  {p.hidden.isHidden && (
                    <Badge color="orange" variant="light">
                      {p.hidden.byAdmin ? 'Masquée par vous' : 'Masquée automatiquement'}
                    </Badge>
                  )}
                  {p.reports.count > 0 && (
                    <Badge color="red" variant="light">
                      {p.reports.count} signalement(s)
                    </Badge>
                  )}
                </Group>
              </Group>
              <Text lh={1.6} style={{ whiteSpace: 'pre-wrap' }}>
                {p.text}
              </Text>
              {p.reports.notes.length > 0 && (
                <Text size="sm" c="dimmed" mt="xs">
                  Remarques : {p.reports.notes.join(' · ')}
                </Text>
              )}
              <Group mt="md">
                {p.hidden.isHidden ? (
                  <Button size="sm" variant="light" leftSection={<IconEye size={16} />} loading={visibility.isPending && visibility.variables?.id === p.id} onClick={() => visibility.mutate({ id: p.id, hidden: false })}>
                    Réafficher
                  </Button>
                ) : (
                  <Button size="sm" variant="default" leftSection={<IconEyeOff size={16} />} onClick={() => setHiding(p)}>
                    Masquer
                  </Button>
                )}
              </Group>
            </Card>
          ))}
          {pages > 1 && <Pagination total={pages} value={page} onChange={setPage} />}
        </Stack>
      )}

      <ReasonModal
        opened={rejecting !== null}
        title="Refuser cette publication"
        description="Elle ne sera pas publiée sur le mur ; le motif est communiqué à son auteur."
        reasons={REJECT_REASONS}
        confirmLabel="Refuser"
        loading={moderate.isPending}
        onClose={() => setRejecting(null)}
        onConfirm={(reason) => rejecting && moderate.mutate({ id: rejecting.id, action: 'reject', reason })}
      />
      <ReasonModal
        opened={hiding !== null}
        title="Masquer cette publication"
        description="Elle disparaît du mur ; son auteur peut la retirer et en écrire une autre."
        reasons={HIDE_REASONS}
        confirmLabel="Masquer"
        loading={visibility.isPending}
        onClose={() => setHiding(null)}
        onConfirm={(reason) => hiding && visibility.mutate({ id: hiding.id, hidden: true, reason })}
      />
    </>
  );
}
