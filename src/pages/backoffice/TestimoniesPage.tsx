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
  rejectionReasons,
  TESTIMONIES_KEY,
  type TestimonyStatus,
} from '@/api/testimonies';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { ReasonModal } from '@/components/testimonies/ReasonModal';
import { TestimonyCard } from '@/components/testimonies/TestimonyCard';
import { useT } from '@/i18n';
import { useOrg } from '@/layouts/OrgContext';
import { notifyError, notifySuccess } from '@/utils/notify';
import { branchOptions } from '@/utils/tree';

const TABS: TestimonyStatus[] = ['PENDING', 'APPROVED', 'REJECTED'];

/**
 * Témoignages des fidèles : relecture avant publication (À valider), publiés et refusés.
 * Réservé aux rôles qui publient (responsables et prédicateurs), branche selon la prédication.
 */
export function TestimoniesPage() {
  const { t: tt } = useT();
  const { org } = useOrg();
  const queryClient = useQueryClient();
  const branches = useBranches(org.id);
  const [params, setParams] = useSearchParams();
  const status = (TABS.find((s) => s === params.get('tab')) ?? 'PENDING') as TestimonyStatus;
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
          ? tt('testimonies.page.approved')
          : tt('testimonies.page.rejected'),
      );
      setRejecting(null);
      await refresh();
    },
    onError: notifyError,
  });

  const teachingTitle = teachingId ? items[0]?.teaching.title : undefined;

  return (
    <>
      <PageHeader
        title={tt('nav.testimonies')}
        description={tt('testimonies.page.description')}
      />

      <Group justify="space-between" mb="md" wrap="wrap" gap="sm">
        <Tabs value={status} onChange={(v) => v && setParam('tab', v === 'PENDING' ? '' : v)} variant="pills" radius="xl">
          <Tabs.List>
            {TABS.map((s) => (
              <Tabs.Tab
                key={s}
                value={s}
                rightSection={
                  counts && counts[s] > 0 ? (
                    <Badge size="sm" variant={s === 'PENDING' ? 'filled' : 'light'} color={s === 'PENDING' ? 'blue' : 'gray'} circle={counts[s] < 10}>
                      {counts[s]}
                    </Badge>
                  ) : null
                }
              >
                {tt(`testimonies.page.tabs.${s}`)}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs>
        {(branches.data?.length ?? 0) > 1 && (
          <Select
            aria-label={tt('testimonies.page.branch')}
            placeholder={tt('testimonies.page.allBranches')}
            data={[{ value: '', label: tt('testimonies.page.allBranches') }, ...branchOptions(branches.data ?? [])]}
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
            {tt('testimonies.page.sermon')}
          </Text>
          <Text size="sm" fw={600}>
            {teachingTitle ?? tt('testimonies.page.selected')}
          </Text>
          <Button size="xs" variant="subtle" color="gray" leftSection={<IconX size={14} />} onClick={() => setParam('teaching', '')}>
            {tt('testimonies.page.allSermons')}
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
          title={tt(`testimonies.page.empty.${status}`)}
          description={status === 'PENDING' ? tt('testimonies.page.emptyHint') : undefined}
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
              {tt('testimonies.page.showMore')}
            </Button>
          )}
        </Stack>
      )}

      <ReasonModal
        opened={rejecting !== null}
        title={rejecting?.status === 'APPROVED' ? tt('testimonies.page.withdrawTitle') : tt('testimonies.page.rejectTitle')}
        description={tt('testimonies.page.rejectDescription')}
        reasons={rejectionReasons()}
        confirmLabel={rejecting?.status === 'APPROVED' ? tt('testimonies.card.withdraw') : tt('testimonies.card.reject')}
        loading={moderate.isPending}
        onClose={() => setRejecting(null)}
        onConfirm={(reason) => rejecting && moderate.mutate({ id: rejecting.id, action: 'reject', reason })}
      />
    </>
  );
}
