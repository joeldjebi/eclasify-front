import { Anchor, Button, Card, Grid, Group, Pagination, Skeleton, Stack, Text } from '@mantine/core';
import { IconBroadcast, IconCheck, IconExternalLink, IconX } from '@tabler/icons-react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '@/api/client';
import type { LiveManaged, LiveReviewStatus } from '@/api/types';
import { FilterChips, useTableState } from '@/components/DataTable';
import { EmptyState } from '@/components/EmptyState';
import { LivePreview, LiveStatusBadge, PlatformLabel } from '@/components/Live';
import { ErrorState } from '@/components/LoadingState';
import { OrgLogo } from '@/components/OrgLogo';
import { PageHeader } from '@/components/PageHeader';
import { ReasonModal } from '@/components/testimonies/ReasonModal';
import { formatDateTime } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';

type ReviewItem = LiveManaged & { organizationTrusted: boolean };
interface ReviewPage {
  items: ReviewItem[];
  total: number;
  page: number;
  limit: number;
  pending: number;
}

const REJECT_REASONS = [
  'Le lien ne mène pas à un culte ou une émission de votre église.',
  'La vidéo est indisponible ou privée.',
  'Le contenu ne respecte pas les règles d’Eclesify.',
] as const;

/** Super Admin : file « Lives à valider » (églises non autorisées), avec aperçu du lecteur. */
export function AdminLivesReviewPage() {
  const queryClient = useQueryClient();
  const table = useTableState({ defaultFilters: { reviewStatus: 'PENDING' }, defaultLimit: 10 });
  const reviewStatus = table.filters.reviewStatus as LiveReviewStatus;
  const [rejecting, setRejecting] = useState<ReviewItem | null>(null);

  const query = useQuery({
    queryKey: ['admin', 'lives', 'review', reviewStatus, table.page, table.limit],
    queryFn: () => api.get<ReviewPage>('/admin/lives/review', { reviewStatus, page: table.page, limit: table.limit }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  const review = useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: 'approve' | 'reject'; reason?: string }) =>
      api.patch<LiveManaged>(`/admin/lives/${id}/review`, { action, reason }),
    onSuccess: async (_l, v) => {
      notifySuccess(v.action === 'approve' ? 'Live validé : il est maintenant visible des fidèles.' : 'Live refusé. L’église verra votre motif.');
      setRejecting(null);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'lives', 'review'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'pending'] });
    },
    onError: notifyError,
  });

  const items = query.data?.items ?? [];
  const pages = Math.max(1, Math.ceil((query.data?.total ?? 0) / table.limit));

  return (
    <>
      <PageHeader
        title="Lives à valider"
        description="Les lives des églises qui ne sont pas encore autorisées à publier directement. Vérifiez que le lien mène bien à un culte ou une émission de l’église, puis validez-le. Pour une église de confiance, activez « Autoriser les lives sans validation » dans sa fiche."
      />
      <Group mb="md">
        <FilterChips
          label="Statut de validation"
          value={reviewStatus}
          onChange={(v) => table.setFilter('reviewStatus', v)}
          options={[
            { value: 'PENDING', label: 'À valider', count: query.data?.pending },
            { value: 'APPROVED', label: 'Validés' },
            { value: 'REJECTED', label: 'Refusés' },
          ]}
        />
      </Group>

      {query.isLoading ? (
        <Skeleton height={280} radius="xl" />
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={IconBroadcast}
          title={reviewStatus === 'PENDING' ? 'Aucun live à valider' : 'Aucun live dans cette catégorie'}
          description={reviewStatus === 'PENDING' ? 'Bonne nouvelle : rien à vérifier pour le moment.' : undefined}
        />
      ) : (
        <Stack gap="md" maw={1100}>
          {items.map((l) => (
            <Card key={l.id} radius="xl" withBorder padding="lg">
              <Grid gap="lg">
                <Grid.Col span={{ base: 12, md: 6 }}>
                  <LivePreview platform={l.platform} url={l.url} embedUrl={l.embedUrl} title={l.title} />
                </Grid.Col>
                <Grid.Col span={{ base: 12, md: 6 }}>
                  <Stack gap="sm">
                    <Group gap="sm" wrap="nowrap">
                      <OrgLogo name={l.org.name} acronym={l.org.acronym} logoUrl={l.org.logoUrl} size={36} radius={10} />
                      <div style={{ minWidth: 0 }}>
                        <Anchor component={Link} to={`/admin/organizations/${l.organizationId}?tab=lives`} fw={600} size="sm">
                          {l.org.name}
                        </Anchor>
                        <Text size="xs" c="dimmed">
                          {l.branch?.name ?? 'Tout le ministère'}
                        </Text>
                      </div>
                    </Group>
                    <Text fw={700} size="lg">
                      {l.title}
                    </Text>
                    {l.description && (
                      <Text size="sm" c="dimmed" lineClamp={3}>
                        {l.description}
                      </Text>
                    )}
                    <Group gap="sm" wrap="wrap">
                      <PlatformLabel platform={l.platform} />
                      <LiveStatusBadge status={l.status} />
                    </Group>
                    <Text size="sm">
                      {l.status === 'LIVE' && l.startedAt
                        ? `En direct depuis ${formatDateTime(l.startedAt)}`
                        : l.scheduledAt
                          ? `Prévu le ${formatDateTime(l.scheduledAt)}`
                          : `Créé le ${formatDateTime(l.createdAt)}`}
                    </Text>
                    <Anchor href={l.url} target="_blank" rel="noopener noreferrer" size="sm" style={{ wordBreak: 'break-all' }}>
                      {l.url} <IconExternalLink size={12} />
                    </Anchor>
                    {l.reviewStatus === 'REJECTED' && l.reviewReason && (
                      <Text size="sm" c="dimmed">
                        Motif du refus : {l.reviewReason}
                      </Text>
                    )}
                    <Group gap="sm" mt="xs">
                      {l.reviewStatus !== 'APPROVED' && (
                        <Button color="teal" leftSection={<IconCheck size={16} />} loading={review.isPending && review.variables?.id === l.id} onClick={() => review.mutate({ id: l.id, action: 'approve' })}>
                          Approuver
                        </Button>
                      )}
                      {l.reviewStatus !== 'REJECTED' && (
                        <Button variant="default" leftSection={<IconX size={16} />} onClick={() => setRejecting(l)}>
                          Refuser
                        </Button>
                      )}
                    </Group>
                  </Stack>
                </Grid.Col>
              </Grid>
            </Card>
          ))}
          {pages > 1 && <Pagination value={table.page} onChange={table.setPage} total={pages} style={{ alignSelf: 'center' }} />}
        </Stack>
      )}

      <ReasonModal
        opened={rejecting !== null}
        title="Refuser ce live ?"
        description="Il ne sera pas visible des fidèles. L’église verra votre motif et pourra corriger le lien pour le soumettre à nouveau."
        reasons={REJECT_REASONS}
        confirmLabel="Refuser"
        loading={review.isPending}
        onClose={() => setRejecting(null)}
        onConfirm={(reason) => rejecting && review.mutate({ id: rejecting.id, action: 'reject', reason })}
      />
    </>
  );
}
