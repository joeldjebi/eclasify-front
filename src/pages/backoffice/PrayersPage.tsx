import {
  Badge,
  Box,
  Button,
  Card,
  Divider,
  Grid,
  Group,
  Paper,
  Select,
  Skeleton,
  Stack,
  Tabs,
  Text,
  Textarea,
  UnstyledButton,
} from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconCheck, IconFlag, IconHeartHandshake, IconLock, IconPhone, IconX } from '@tabler/icons-react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '@/api/client';
import { useMyOrganizations } from '@/api/hooks';
import {
  type OrgWallPage,
  PRAYER_KEY,
  PRAYER_STATUSES,
  type PrayerDetail,
  type PrayerListPage,
  type PrayerStatus,
  type PrayerTeamMember,
  usePendingWall,
  type WallPostItem,
  type WallStatus,
} from '@/api/prayer';
import { FilterChips } from '@/components/DataTable';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { ReasonModal } from '@/components/testimonies/ReasonModal';
import { useT } from '@/i18n';
import { useOrg } from '@/layouts/OrgContext';
import { formatDate, formatDateTime } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';

const STATUS_COLOR: Record<PrayerStatus, string> = { RECEIVED: 'blue', PRAYED: 'teal', ANSWERED: 'green', CLOSED: 'gray' };
const WALL_TABS: WallStatus[] = ['PENDING', 'APPROVED', 'REJECTED'];

/** Boîte « Prières » : demandes de prière confiées à l'église, et validation du mur de prière. */
export function PrayersPage() {
  const { t } = useT();
  const { org } = useOrg();
  const mine = useMyOrganizations();
  const roles = mine.data?.find((m) => m.id === org.id)?.roles.map((r) => r.role) ?? [];
  // Le pasteur et les administrateurs gèrent le mur et confient les demandes ; l'équipe de prière lit les siennes
  const isAdmin = roles.includes('ORG_ADMIN') || roles.includes('BRANCH_ADMIN');
  const [params, setParams] = useSearchParams();
  const tab = isAdmin && params.get('tab') === 'wall' ? 'wall' : 'requests';
  const pendingWall = usePendingWall(org.id, isAdmin);

  return (
    <>
      <PageHeader title={t('nav.prayers')} description={t('prayers.page.description')} />
      {isAdmin && (
        <Tabs
          value={tab}
          onChange={(v) => setParams(v === 'wall' ? { tab: 'wall' } : {}, { replace: true })}
          variant="pills"
          radius="xl"
          mb="md"
        >
          <Tabs.List>
            <Tabs.Tab value="requests">{t('prayers.page.tabRequests')}</Tabs.Tab>
            <Tabs.Tab
              value="wall"
              rightSection={
                (pendingWall.data?.pending ?? 0) > 0 ? (
                  <Badge size="sm" circle>
                    {pendingWall.data?.pending}
                  </Badge>
                ) : null
              }
            >
              {t('prayers.page.tabWall')}
            </Tabs.Tab>
          </Tabs.List>
        </Tabs>
      )}
      {tab === 'wall' ? <WallModeration orgId={org.id} /> : <Inbox orgId={org.id} isAdmin={isAdmin} />}
    </>
  );
}

function Inbox({ orgId, isAdmin }: { orgId: string; isAdmin: boolean }) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const need = params.get('need') ?? '';
  const selected = params.get('id') ?? '';
  const setParam = (key: string, value: string) =>
    setParams(
      (p) => {
        if (value) p.set(key, value);
        else p.delete(key);
        return p;
      },
      { replace: true },
    );

  const needs = useQuery({
    queryKey: ['catalog', 'needs', 'all'],
    queryFn: () => api.get<{ items: { slug: string; shortLabel: string }[] }>('/catalog/needs'),
    staleTime: 10 * 60_000,
  });

  const list = useInfiniteQuery({
    queryKey: [PRAYER_KEY, 'list', orgId, status, need],
    queryFn: ({ pageParam }) =>
      api.get<PrayerListPage>(`/organizations/${orgId}/prayer-requests`, {
        status: status || undefined,
        need: need || undefined,
        cursor: pageParam,
        limit: 15,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const counts = list.data?.pages[0]?.counts;

  return (
    <Grid gap="lg" align="flex-start">
      <Grid.Col span={{ base: 12, md: 5, lg: 4 }}>
        <Stack gap="sm" mb="md">
          <FilterChips
            label={t('prayers.page.statusFilter')}
            value={status}
            onChange={(v) => setParam('status', v)}
            options={[
              { value: '', label: t('prayers.page.all') },
              ...PRAYER_STATUSES.map((s) => ({ value: s, label: t(`prayers.status.${s}`), count: counts?.[s] })),
            ]}
          />
          <Select
            aria-label={t('prayers.page.needFilter')}
            placeholder={t('prayers.page.allNeeds')}
            clearable
            data={[
              ...(needs.data?.items ?? []).map((n) => ({ value: n.slug, label: n.shortLabel })),
              { value: 'other', label: t('prayers.page.other') },
            ]}
            value={need || null}
            onChange={(v) => setParam('need', v ?? '')}
          />
        </Stack>
        {list.isLoading ? (
          <Stack gap="xs">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={92} radius="lg" />
            ))}
          </Stack>
        ) : list.error ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={IconHeartHandshake}
            title={status || need ? t('prayers.page.emptyFiltered') : t('prayers.page.emptyTitle')}
            description={status || need ? undefined : t('prayers.page.emptyHint')}
          />
        ) : (
          <Stack gap="xs">
            {items.map((r) => (
              <UnstyledButton key={r.id} onClick={() => setParam('id', r.id)} aria-pressed={selected === r.id}>
                <Paper
                  withBorder
                  radius="lg"
                  p="md"
                  bg={selected === r.id ? 'var(--app-surface-muted)' : undefined}
                  style={selected === r.id ? { borderColor: 'var(--mantine-primary-color-filled)' } : undefined}
                >
                  <Group justify="space-between" wrap="nowrap" gap="xs" mb={4}>
                    <Group gap={8} wrap="nowrap" style={{ minWidth: 0 }}>
                      {r.isNew && (
                        <Box w={8} h={8} style={{ borderRadius: 8, background: 'var(--mantine-primary-color-filled)', flex: 'none' }} aria-label={t('prayers.list.newBadge')} />
                      )}
                      <Text fw={r.isNew ? 800 : 500} truncate>
                        {r.displayName}
                      </Text>
                    </Group>
                    <Text size="xs" c="dimmed" style={{ flex: 'none' }}>
                      {formatDate(r.createdAt)}
                    </Text>
                  </Group>
                  <Text size="sm" fw={r.isNew ? 700 : 400} c={r.isNew ? undefined : 'dimmed'} lineClamp={2}>
                    {r.preview}
                  </Text>
                  <Group gap={6} mt={8}>
                    <Badge size="sm" variant="light" color={STATUS_COLOR[r.status]}>
                      {t(`prayers.status.${r.status}`)}
                    </Badge>
                    {r.need && (
                      <Badge size="sm" variant="outline" color="gray">
                        {r.need.label}
                      </Badge>
                    )}
                    {r.prayedCount > 0 && (
                      <Text size="xs" c="dimmed">
                        {t('prayers.list.prayedTimes', { count: r.prayedCount })}
                      </Text>
                    )}
                    {r.reported && (
                      <Badge size="sm" variant="light" color="orange">
                        {t('prayers.list.reported')}
                      </Badge>
                    )}
                  </Group>
                </Paper>
              </UnstyledButton>
            ))}
            {list.hasNextPage && (
              <Button variant="default" onClick={() => void list.fetchNextPage()} loading={list.isFetchingNextPage}>
                {t('prayers.page.showMore')}
              </Button>
            )}
          </Stack>
        )}
      </Grid.Col>
      <Grid.Col span={{ base: 12, md: 7, lg: 8 }}>
        {selected ? (
          <RequestDetail
            key={selected}
            id={selected}
            orgId={orgId}
            isAdmin={isAdmin}
            onChanged={() => void queryClient.invalidateQueries({ queryKey: [PRAYER_KEY] })}
          />
        ) : (
          <Paper radius="xl" p="xl" bg="var(--app-surface-muted)">
            <EmptyState icon={IconLock} title={t('prayers.page.selectOne')} description={t('prayers.page.privacy')} py={32} />
          </Paper>
        )}
      </Grid.Col>
    </Grid>
  );
}

function RequestDetail({ id, orgId, isAdmin, onChanged }: { id: string; orgId: string; isAdmin: boolean; onChanged: () => void }) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const key = [PRAYER_KEY, 'detail', id];
  const detail = useQuery({ queryKey: key, queryFn: () => api.get<PrayerDetail>(`/prayer-requests/${id}`), staleTime: Infinity });
  const team = useQuery({
    queryKey: [PRAYER_KEY, 'team', orgId],
    queryFn: () => api.get<{ items: PrayerTeamMember[] }>(`/organizations/${orgId}/prayer-team`),
    enabled: isAdmin,
  });
  // null : champ non modifié, on affiche la note enregistrée
  const [draft, setDraft] = useState<string | null>(null);
  const note = draft ?? detail.data?.note ?? '';
  const setNote = setDraft;

  const done = (message: string) => (updated: PrayerDetail) => {
    queryClient.setQueryData(key, updated);
    notifySuccess(message);
    onChanged();
  };
  const prayed = useMutation({
    mutationFn: () => api.post<PrayerDetail>(`/prayer-requests/${id}/prayed`),
    onSuccess: done(t('prayers.detail.prayedDone')),
    onError: notifyError,
  });
  const saveNote = useMutation({
    mutationFn: () => api.patch<PrayerDetail>(`/prayer-requests/${id}/note`, { note: note.trim() || null }),
    onSuccess: (updated) => {
      setDraft(null);
      done(t('prayers.detail.noteSaved'))(updated);
    },
    onError: notifyError,
  });
  const assign = useMutation({
    mutationFn: (userId: string | null) => api.patch<PrayerDetail>(`/prayer-requests/${id}/assign`, { userId }),
    onSuccess: done(t('prayers.detail.assigned')),
    onError: notifyError,
  });
  const report = useMutation({
    mutationFn: () => api.post<PrayerDetail>(`/prayer-requests/${id}/report`, {}),
    onSuccess: done(t('prayers.detail.reported')),
    onError: notifyError,
  });
  const close = useMutation({
    mutationFn: () => api.post<PrayerDetail>(`/prayer-requests/${id}/close`),
    onSuccess: done(t('prayers.detail.closed')),
    onError: notifyError,
  });

  const confirm = (title: string, text: string, label: string, run: () => void) =>
    modals.openConfirmModal({
      title,
      children: <Text size="sm">{text}</Text>,
      labels: { confirm: label, cancel: t('prayers.detail.cancel') },
      onConfirm: run,
    });

  if (detail.isLoading) return <Skeleton height={420} radius="xl" />;
  if (detail.error || !detail.data) return <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />;
  const d = detail.data;
  const finished = d.status === 'ANSWERED' || d.status === 'CLOSED';
  const whatsapp = d.phone ? `https://wa.me/${d.phone.replace(/\D/g, '')}` : null;

  return (
    <Card withBorder radius="xl" p="xl">
      <Group justify="space-between" align="flex-start" wrap="wrap" gap="xs">
        <Stack gap={2}>
          <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
            {t('prayers.detail.from')}
          </Text>
          <Text fz={22} fw={700}>
            {d.displayName}
          </Text>
          <Text size="sm" c="dimmed">
            {formatDateTime(d.createdAt)}
          </Text>
        </Stack>
        <Group gap={6}>
          <Badge variant="light" color={STATUS_COLOR[d.status]}>
            {t(`prayers.status.${d.status}`)}
          </Badge>
          {d.need && (
            <Badge variant="outline" color="gray">
              {d.need.label}
            </Badge>
          )}
          <Badge variant="light" color="gray" leftSection={<IconLock size={12} />}>
            {t(`prayers.visibility.${d.visibility}`)}
          </Badge>
        </Group>
      </Group>

      <Paper radius="lg" p="lg" mt="lg" bg="var(--app-surface-muted)">
        <Text fz="lg" lh={1.6} style={{ whiteSpace: 'pre-wrap' }}>
          {d.text}
        </Text>
      </Paper>

      <Paper radius="lg" p="md" mt="md" withBorder>
        {d.phone ? (
          <Group gap="sm" wrap="wrap">
            <IconPhone size={18} />
            <Text size="sm">
              {t('prayers.detail.contact')} {d.contactChannel === 'WHATSAPP' ? t('prayers.detail.contactWhatsapp') : t('prayers.detail.contactCall')}
            </Text>
            <Button component="a" size="xs" variant="light" href={d.contactChannel === 'WHATSAPP' && whatsapp ? whatsapp : `tel:${d.phone}`} target={d.contactChannel === 'WHATSAPP' ? '_blank' : undefined} rel="noreferrer">
              {d.phone}
            </Button>
          </Group>
        ) : (
          <Text size="sm" c="dimmed">
            {t('prayers.detail.noContact')}
          </Text>
        )}
      </Paper>

      <Stack gap="xs" mt="xl">
        {finished ? (
          <Text c="dimmed" ta="center">
            {t('prayers.detail.finished')}
          </Text>
        ) : (
          <Button size="xl" radius="xl" fullWidth leftSection={<IconHeartHandshake size={24} />} loading={prayed.isPending} onClick={() => prayed.mutate()}>
            {t('prayers.detail.prayedButton')}
          </Button>
        )}
        <Text size="sm" c="dimmed" ta="center">
          {t('prayers.detail.prayedCount', { count: d.prayedCount })}
          {d.lastPrayedAt ? ` · ${t('prayers.detail.lastPrayed', { date: formatDate(d.lastPrayedAt) })}` : ''}
        </Text>
        {!finished && (
          <Text size="xs" c="dimmed" ta="center">
            {t('prayers.detail.prayedHint')}
          </Text>
        )}
      </Stack>

      <Divider my="xl" />

      <Stack gap="md">
        <Textarea
          label={t('prayers.detail.note')}
          description={t('prayers.detail.noteHint')}
          autosize
          minRows={2}
          maxRows={8}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
        <Group justify="flex-end">
          <Button variant="light" size="xs" disabled={note.trim() === (d.note ?? '')} loading={saveNote.isPending} onClick={() => saveNote.mutate()}>
            {t('prayers.detail.noteSave')}
          </Button>
        </Group>
        {isAdmin && (
          <Select
            label={t('prayers.detail.assign')}
            placeholder={t('prayers.detail.assignNone')}
            clearable
            data={(team.data?.items ?? []).map((m) => ({ value: m.id, label: m.name }))}
            value={d.assignedTo?.id ?? null}
            onChange={(v) => assign.mutate(v)}
            disabled={assign.isPending}
          />
        )}
        <Group justify="space-between" mt="xs">
          <Button
            variant="subtle"
            color="orange"
            leftSection={<IconFlag size={16} />}
            disabled={d.reported}
            onClick={() => confirm(t('prayers.detail.reportTitle'), t('prayers.detail.reportText'), t('prayers.detail.reportConfirm'), () => report.mutate())}
          >
            {d.reported ? t('prayers.list.reported') : t('prayers.detail.report')}
          </Button>
          {d.status !== 'CLOSED' && (
            <Button
              variant="default"
              leftSection={<IconX size={16} />}
              onClick={() => confirm(t('prayers.detail.closeTitle'), t('prayers.detail.closeText'), t('prayers.detail.closeConfirm'), () => close.mutate())}
            >
              {t('prayers.detail.close')}
            </Button>
          )}
        </Group>
      </Stack>
    </Card>
  );
}

function WallModeration({ orgId }: { orgId: string }) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const status = (WALL_TABS.find((s) => s === params.get('wall')) ?? 'PENDING') as WallStatus;
  const [rejecting, setRejecting] = useState<WallPostItem | null>(null);

  const list = useInfiniteQuery({
    queryKey: [PRAYER_KEY, 'wall', orgId, status],
    queryFn: ({ pageParam }) => api.get<OrgWallPage>(`/organizations/${orgId}/prayer-wall`, { status, cursor: pageParam, limit: 10 }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const counts = list.data?.pages[0]?.counts;

  const moderate = useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: 'approve' | 'reject'; reason?: string }) =>
      api.patch(`/prayer-wall/${id}/moderation`, { action, reason }),
    onSuccess: async (_r, v) => {
      notifySuccess(v.action === 'approve' ? t('prayers.wall.approved') : t('prayers.wall.rejected'));
      setRejecting(null);
      await queryClient.invalidateQueries({ queryKey: [PRAYER_KEY] });
    },
    onError: notifyError,
  });

  const reasons = [t('testimonies.rejection.medical'), t('testimonies.rejection.personal'), t('testimonies.rejection.offTopic')];

  return (
    <>
      <Text c="dimmed" mb="md">
        {t('prayers.wall.description')}
      </Text>
      <Tabs value={status} onChange={(v) => v && setParams(v === 'PENDING' ? { tab: 'wall' } : { tab: 'wall', wall: v }, { replace: true })} variant="outline" radius="md" mb="md">
        <Tabs.List>
          {WALL_TABS.map((s) => (
            <Tabs.Tab key={s} value={s} rightSection={counts && counts[s] > 0 ? <Badge size="sm" variant="light" color="gray">{counts[s]}</Badge> : null}>
              {t(`prayers.wall.tabs.${s}`)}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>
      {list.isLoading ? (
        <Skeleton height={140} radius="xl" />
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon={status === 'PENDING' ? IconCheck : IconHeartHandshake} title={t(`prayers.wall.empty.${status}`)} />
      ) : (
        <Stack gap="md" maw={760}>
          {items.map((p) => (
            <Card key={p.id} withBorder radius="xl" p="lg">
              <Group justify="space-between" mb="xs">
                <Text fw={700}>{p.displayName}</Text>
                <Group gap={8}>
                  {p.hidden && <Badge color="orange" variant="light">{t('prayers.wall.hiddenBadge')}</Badge>}
                  <Text size="xs" c="dimmed">{formatDate(p.createdAt)}</Text>
                </Group>
              </Group>
              <Text fz="md" lh={1.6} style={{ whiteSpace: 'pre-wrap' }}>{p.text}</Text>
              {p.rejectionReason && <Text size="sm" c="dimmed" mt="xs">{p.rejectionReason}</Text>}
              {status === 'APPROVED' && <Text size="sm" c="dimmed" mt="xs">{t('prayers.wall.prayCount', { count: p.prayCount })}</Text>}
              {status !== 'REJECTED' && (
                <Group mt="md" gap="xs">
                  {status === 'PENDING' && (
                    <Button size="sm" leftSection={<IconCheck size={16} />} loading={moderate.isPending && moderate.variables?.id === p.id} onClick={() => moderate.mutate({ id: p.id, action: 'approve' })}>
                      {t('prayers.wall.approve')}
                    </Button>
                  )}
                  <Button size="sm" variant="default" leftSection={<IconX size={16} />} onClick={() => setRejecting(p)}>
                    {t('prayers.wall.reject')}
                  </Button>
                </Group>
              )}
            </Card>
          ))}
          {list.hasNextPage && (
            <Button variant="default" onClick={() => void list.fetchNextPage()} loading={list.isFetchingNextPage} style={{ alignSelf: 'center' }}>
              {t('prayers.page.showMore')}
            </Button>
          )}
        </Stack>
      )}
      <ReasonModal
        opened={rejecting !== null}
        title={t('prayers.wall.rejectTitle')}
        description={t('prayers.wall.rejectDescription')}
        reasons={reasons}
        confirmLabel={t('prayers.wall.reject')}
        loading={moderate.isPending}
        onClose={() => setRejecting(null)}
        onConfirm={(reason) => rejecting && moderate.mutate({ id: rejecting.id, action: 'reject', reason })}
      />
    </>
  );
}
