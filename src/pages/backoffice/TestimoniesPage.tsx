import { Badge, Button, Group, Select, Skeleton, Stack, Tabs, Text } from '@mantine/core';
import { IconCheck, IconHeartHandshake, IconX } from '@tabler/icons-react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '@/api/client';
import { useBranches } from '@/api/hooks';
import {
  type ModeratedTestimony,
  type OrgTestimoniesPage,
  REJECTION_REASONS,
  TESTIMONIES_KEY,
  type TestimonyStatus,
} from '@/api/testimonies';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { ReasonModal } from '@/components/testimonies/ReasonModal';
import { TestimonyCard } from '@/components/testimonies/TestimonyCard';
import { useOrg } from '@/layouts/OrgContext';
import { notifyError, notifySuccess } from '@/utils/notify';
import { branchOptions } from '@/utils/tree';

const TABS: { value: TestimonyStatus; label: string; empty: string; hint?: string }[] = [
  {
    value: 'PENDING',
    label: 'À valider',
    empty: 'Aucun témoignage à relire',
    hint: 'Quand un fidèle écrit ce qu’un message a changé pour lui, son témoignage arrive ici avant d’être publié.',
  },
  { value: 'APPROVED', label: 'Publiés', empty: 'Aucun témoignage publié pour le moment' },
  { value: 'REJECTED', label: 'Refusés', empty: 'Aucun témoignage refusé' },
];

/**
 * Témoignages des fidèles : relecture avant publication (À valider), publiés et refusés.
 * Réservé aux rôles qui publient (responsables et prédicateurs), branche selon la prédication.
 */
export function TestimoniesPage() {
  const { org } = useOrg();
  const queryClient = useQueryClient();
  const branches = useBranches(org.id);
  const [params, setParams] = useSearchParams();
  const status = (TABS.find((t) => t.value === params.get('tab'))?.value ?? 'PENDING') as TestimonyStatus;
  const branchId = params.get('branch') ?? '';
  const teachingId = params.get('teaching') ?? '';
  const [rejecting, setRejecting] = useState<ModeratedTestimony | null>(null);

  const setParam = (key: string, value: string) =>
    setParams(
      (p) => {
        if (value) p.set(key, value);
        else p.delete(key);
        return p;
      },
      { replace: true },
    );

  const list = useInfiniteQuery({
    queryKey: [TESTIMONIES_KEY, 'org', org.id, status, branchId, teachingId],
    queryFn: ({ pageParam }) =>
      api.get<OrgTestimoniesPage>(`/organizations/${org.id}/testimonies`, {
        status,
        branchId: branchId || undefined,
        teachingId: teachingId || undefined,
        cursor: pageParam,
        limit: 10,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const counts = list.data?.pages[0]?.counts;

  const refresh = () => queryClient.invalidateQueries({ queryKey: [TESTIMONIES_KEY] });

  const moderate = useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: 'approve' | 'reject'; reason?: string }) =>
      api.patch<ModeratedTestimony>(`/testimonies/${id}/moderation`, { action, reason }),
    onSuccess: async (_t, v) => {
      notifySuccess(
        v.action === 'approve'
          ? 'Témoignage publié : il encourage maintenant d’autres fidèles dans l’application.'
          : 'Témoignage refusé. La personne verra votre motif dans l’application.',
      );
      setRejecting(null);
      await refresh();
    },
    onError: notifyError,
  });

  const tab = TABS.find((t) => t.value === status)!;
  const teachingTitle = teachingId ? items[0]?.teaching.title : undefined;

  return (
    <>
      <PageHeader
        title="Témoignages"
        description="Ce que vos messages ont changé dans la vie des fidèles. Relisez chaque témoignage avant sa publication : pas de promesse médicale, pas d’informations personnelles sur d’autres personnes, un ton respectueux."
      />

      <Group justify="space-between" mb="md" wrap="wrap" gap="sm">
        <Tabs value={status} onChange={(v) => v && setParam('tab', v === 'PENDING' ? '' : v)} variant="pills" radius="xl">
          <Tabs.List>
            {TABS.map((t) => (
              <Tabs.Tab
                key={t.value}
                value={t.value}
                rightSection={
                  counts && counts[t.value] > 0 ? (
                    <Badge size="sm" variant={t.value === 'PENDING' ? 'filled' : 'light'} color={t.value === 'PENDING' ? 'blue' : 'gray'} circle={counts[t.value] < 10}>
                      {counts[t.value]}
                    </Badge>
                  ) : null
                }
              >
                {t.label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs>
        {(branches.data?.length ?? 0) > 1 && (
          <Select
            aria-label="Branche"
            placeholder="Toutes les branches"
            data={[{ value: '', label: 'Toutes les branches' }, ...branchOptions(branches.data ?? [])]}
            value={branchId}
            onChange={(v) => setParam('branch', v ?? '')}
            allowDeselect={false}
            w={{ base: '100%', xs: 260 }}
          />
        )}
      </Group>

      {teachingId && (
        <Group gap="xs" mb="md">
          <Text size="sm" c="dimmed">
            Prédication :
          </Text>
          <Text size="sm" fw={600}>
            {teachingTitle ?? 'sélectionnée'}
          </Text>
          <Button size="xs" variant="subtle" color="gray" leftSection={<IconX size={14} />} onClick={() => setParam('teaching', '')}>
            Toutes les prédications
          </Button>
        </Group>
      )}

      {list.isLoading ? (
        <Stack gap="md">
          {[0, 1].map((i) => (
            <Skeleton key={i} height={220} radius="xl" />
          ))}
        </Stack>
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={status === 'PENDING' ? IconCheck : IconHeartHandshake}
          title={tab.empty}
          description={status === 'PENDING' ? tab.hint : undefined}
        />
      ) : (
        <Stack gap="md" maw={820}>
          {items.map((t) => (
            <TestimonyCard
              key={t.id}
              testimony={t}
              teachingLink={`/o/${org.id}/teachings/${t.teaching.id}`}
              busy={moderate.isPending && moderate.variables?.id === t.id}
              onApprove={() => moderate.mutate({ id: t.id, action: 'approve' })}
              onReject={() => setRejecting(t)}
            />
          ))}
          {list.hasNextPage && (
            <Button variant="default" onClick={() => void list.fetchNextPage()} loading={list.isFetchingNextPage} style={{ alignSelf: 'center' }}>
              Afficher plus
            </Button>
          )}
        </Stack>
      )}

      <ReasonModal
        opened={rejecting !== null}
        title={rejecting?.status === 'APPROVED' ? 'Retirer ce témoignage ?' : 'Refuser ce témoignage ?'}
        description="Il ne sera pas visible dans l’application. Choisissez un motif : la personne le verra et pourra modifier son témoignage."
        reasons={REJECTION_REASONS}
        confirmLabel={rejecting?.status === 'APPROVED' ? 'Retirer' : 'Refuser'}
        loading={moderate.isPending}
        onClose={() => setRejecting(null)}
        onConfirm={(reason) => rejecting && moderate.mutate({ id: rejecting.id, action: 'reject', reason })}
      />
    </>
  );
}
