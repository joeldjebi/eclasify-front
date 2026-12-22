import { Alert, Anchor, Avatar, Badge, Button, Drawer, Group, Image, SimpleGrid, Stack, Text, Textarea, Title } from '@mantine/core';
import { IconCheck, IconEye, IconEyeOff, IconMovie, IconStar, IconX } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import type { AdminTeachingDetail, FeaturedAdmin } from '@/api/admin';
import { api } from '@/api/client';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { StatusBadge } from '@/components/StatusBadge';
import { notVisibleReasonLabels } from '@/utils/adminLabels';
import { formatDateTime, formatDuration, formatNumber, fullName } from '@/utils/format';
import { teachingDisplayStatus } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';

const GENRE_LABELS: Record<string, string> = { FILM: 'Film', DOCUMENTARY: 'Documentaire', DRAMA: 'Épisode de drama' };
const AGE_LABELS: Record<string, string> = { ALL: 'tout public', AGE_12: '12 ans et +', AGE_16: '16 ans et +' };

/** Fiche d'un enseignement dans la console : aperçu, statistiques, masquage, mise à la une. */
export function AdminTeachingDrawer({ teachingId, onClose }: { teachingId: string | null; onClose: () => void }) {
  return (
    <Drawer opened={Boolean(teachingId)} onClose={onClose} position="right" size="lg" title="Enseignement">
      {teachingId && <TeachingDetail id={teachingId} />}
    </Drawer>
  );
}

function TeachingDetail({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const [hiding, setHiding] = useState(false);
  const [reason, setReason] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const query = useQuery({
    queryKey: ['admin', 'teachings', 'detail', id],
    queryFn: () => api.get<AdminTeachingDetail>(`/admin/teachings/${id}`),
  });
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'teachings'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'featured'] }),
    ]);

  const moderate = useMutation({
    mutationFn: (body: { action: 'hide' | 'unhide'; reason?: string }) => api.patch(`/admin/teachings/${id}/moderation`, body),
    onSuccess: async (_d, body) => {
      notifySuccess(body.action === 'hide' ? 'Enseignement retiré de l’app.' : 'Enseignement de nouveau visible dans l’app.');
      setHiding(false);
      setReason('');
      await refresh();
    },
    onError: notifyError,
  });
  // Premier film d'un ministère : la validation libère aussi ses autres titres en attente
  const filmReview = useMutation({
    mutationFn: (body: { action: 'approve' } | { action: 'reject'; note: string }) =>
      api.post(`/admin/teachings/${id}/film-review/${body.action}`, body.action === 'reject' ? { note: body.note } : {}),
    onSuccess: async (_d, body) => {
      notifySuccess(body.action === 'approve' ? 'Film validé : il apparaît dans l’app, et les prochains du ministère aussi.' : 'Film refusé : il revient en brouillon avec votre motif.');
      setRejecting(false);
      setNote('');
      await refresh();
    },
    onError: notifyError,
  });
  const feature = useMutation({
    mutationFn: async (value: boolean) => {
      const current = await api.get<FeaturedAdmin>('/admin/featured');
      const ids = current.heroes.map((h) => h.id).filter((h) => h !== id);
      return api.put('/admin/featured', { teachingIds: value ? [id, ...ids] : ids });
    },
    onSuccess: async (_d, value) => {
      notifySuccess(value ? 'Mis à la une de l’app.' : 'Retiré de la une.');
      await refresh();
    },
    onError: notifyError,
  });

  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState error={query.error} />;
  const t = query.data;
  const stats: [string, number][] = [
    ['Écoutes qualifiées', t.counts.qualifiedListens],
    ['Auditeurs uniques', t.counts.uniqueListeners],
    ['Lectures commencées', t.counts.startedPlaybacks],
    ['Écoutes terminées', t.counts.completedPlaybacks],
    ['J’aime', t.counts.likes],
    ['Commentaires', t.counts.comments],
    ['Partages ouverts', t.counts.openedShares],
  ];

  return (
    <Stack gap="md">
      {t.coverWideUrl || t.coverUrl ? <Image src={t.coverWideUrl ?? t.coverUrl} radius="md" mah={220} fit="cover" alt="" /> : null}
      <div>
        <Title order={3}>{t.title}</Title>
        <Text size="sm" c="dimmed">
          {t.servant ? (
            <>
              {t.servant.displayName} · {t.servant.type.name}
            </>
          ) : (
            <>
              {t.preacher.name} ·{' '}
              <Anchor component={Link} to={`/admin/organizations/${t.organization.id}`} size="sm">
                {t.organization.name}
              </Anchor>{' '}
              · {t.branch.name}
            </>
          )}
          {t.series ? ` · série « ${t.series.title} »` : ''}
        </Text>
        {t.servant && (
          <Group gap="xs" mt={6}>
            <Avatar src={t.servant.photoUrl} size="sm" radius="xl" name={t.servant.displayName} />
            <Anchor component={Link} to={`/admin/servants?open=${t.servant.id}`} size="sm">
              Serviteur de Dieu : {t.servant.displayName}
            </Anchor>
            <Anchor component={Link} to={`/admin/teachings?servantId=${t.servant.id}`} size="sm">
              Tous ses messages
            </Anchor>
          </Group>
        )}
      </div>
      <Group gap="xs">
        {t.hiddenByAdmin ? <StatusBadge value={{ label: 'Masqué par Eclesify', color: 'orange' }} /> : <StatusBadge value={teachingDisplayStatus(t)} />}
        {t.isHero && <StatusBadge value={{ label: 'À la une', color: 'blue' }} />}
        {t.collections.map((c) => (
          <Badge key={c.id} variant="light" color="gray">
            {c.title}
          </Badge>
        ))}
        {t.themes.map((th) => (
          <Badge key={th.id} variant="light" color="gray">
            {th.name}
          </Badge>
        ))}
      </Group>

      {t.genre && t.genre !== 'MESSAGE' && (
        <Alert color={t.awaitingFilmReview ? 'orange' : 'grape'} variant="light" radius="md" icon={<IconMovie size={18} />} title={GENRE_LABELS[t.genre]}>
          <Text size="sm">
            Âge conseillé : {t.ageRating ? AGE_LABELS[t.ageRating] : 'non précisé'} · Accès : gratuit · Droits{' '}
            {t.rightsAttestedAt ? `attestés le ${formatDateTime(t.rightsAttestedAt)}` : 'non attestés'}
          </Text>
          {t.awaitingFilmReview && (
            <>
              <Text size="sm" mt="xs">
                Premier film de ce ministère : vérifiez qu’il convient à l’app et que le ministère peut le diffuser. Une fois validé, ses prochains films paraissent
                directement.
              </Text>
              <Group gap="xs" mt="sm">
                <Button size="xs" color="green" leftSection={<IconCheck size={14} />} loading={filmReview.isPending && !rejecting} onClick={() => filmReview.mutate({ action: 'approve' })}>
                  Valider le film
                </Button>
                <Button size="xs" color="red" variant="light" leftSection={<IconX size={14} />} onClick={() => setRejecting(true)}>
                  Refuser
                </Button>
              </Group>
              {rejecting && (
                <Stack gap="xs" mt="sm">
                  <Textarea
                    label="Motif du refus (visible par le ministère)"
                    required
                    minRows={2}
                    maxLength={500}
                    value={note}
                    onChange={(e) => setNote(e.currentTarget.value)}
                  />
                  <Group gap="xs">
                    <Button size="xs" color="red" disabled={note.trim().length < 3} loading={filmReview.isPending} onClick={() => filmReview.mutate({ action: 'reject', note: note.trim() })}>
                      Confirmer le refus
                    </Button>
                    <Button size="xs" variant="subtle" color="gray" onClick={() => setRejecting(false)}>
                      Annuler
                    </Button>
                  </Group>
                </Stack>
              )}
            </>
          )}
        </Alert>
      )}

      {t.isPubliclyVisible ? (
        <Alert color="green" variant="light" radius="md">
          Visible dans l’app (catalogue, classements, partages).
        </Alert>
      ) : (
        <Alert color="gray" variant="light" radius="md" title="Pas visible dans l’app">
          {t.notVisibleReasons.map((r) => notVisibleReasonLabels[r]).join(', ')}.
          {t.hiddenByAdmin && t.adminHiddenReason ? ` Motif : ${t.adminHiddenReason} (le ${formatDateTime(t.adminHiddenAt)}).` : ''}
        </Alert>
      )}

      {t.videoUrl ? (
        <video src={t.videoUrl} controls style={{ width: '100%', borderRadius: 8 }} />
      ) : t.streamUrl ? (
        <audio src={t.streamUrl} controls style={{ width: '100%' }} />
      ) : (
        <Text size="sm" c="dimmed">
          Aperçu indisponible{t.mediaError ? ` : ${t.mediaError}` : ' (fichier pas encore prêt).'}
        </Text>
      )}

      <Group gap="sm">
        {t.hiddenByAdmin ? (
          <Button leftSection={<IconEye size={16} />} color="green" variant="light" loading={moderate.isPending} onClick={() => moderate.mutate({ action: 'unhide' })}>
            Rétablir dans l’app
          </Button>
        ) : (
          <Button leftSection={<IconEyeOff size={16} />} color="orange" variant="light" onClick={() => setHiding(true)}>
            Masquer dans l’app
          </Button>
        )}
        <Button
          leftSection={<IconStar size={16} />}
          variant={t.isHero ? 'default' : 'light'}
          loading={feature.isPending}
          disabled={!t.isHero && !t.isPubliclyVisible}
          onClick={() => feature.mutate(!t.isHero)}
        >
          {t.isHero ? 'Retirer de la une' : 'Mettre à la une'}
        </Button>
      </Group>
      {hiding && (
        <Stack gap="xs">
          <Textarea
            label="Motif (visible par l’église dans son journal d’activité)"
            required
            minRows={2}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.currentTarget.value)}
          />
          <Group gap="xs">
            <Button color="orange" disabled={reason.trim().length < 3} loading={moderate.isPending} onClick={() => moderate.mutate({ action: 'hide', reason: reason.trim() })}>
              Confirmer le masquage
            </Button>
            <Button variant="subtle" color="gray" onClick={() => setHiding(false)}>
              Annuler
            </Button>
          </Group>
        </Stack>
      )}

      {(t.reports?.length ?? 0) > 0 && (
        <Stack gap="xs" data-testid="teaching-reports">
          <Title order={5}>Signalements ({formatNumber(t.counts.reports ?? t.reports?.length ?? 0)})</Title>
          {t.reports?.map((r) => (
            <Alert key={r.id} color="red" variant="light" radius="md">
              <Text size="sm" style={{ whiteSpace: 'pre-line' }}>
                {r.reason}
              </Text>
              <Text size="xs" c="dimmed" mt={4}>
                {r.reporter ? fullName(r.reporter) || 'Fidèle' : 'Compte supprimé'} · {formatDateTime(r.createdAt)}
              </Text>
            </Alert>
          ))}
        </Stack>
      )}

      <SimpleGrid cols={3} spacing="sm">
        {stats.map(([label, n]) => (
          <div key={label}>
            <Text fw={700} fz="lg">
              {formatNumber(n)}
            </Text>
            <Text size="xs" c="dimmed">
              {label}
            </Text>
          </div>
        ))}
      </SimpleGrid>

      <Stack gap={4}>
        <Text size="sm">Durée : {formatDuration(t.durationSec)}</Text>
        <Text size="sm">Publié le : {formatDateTime(t.publishedAt)}</Text>
        <Text size="sm">Créé le : {formatDateTime(t.createdAt)} par {fullName(t.createdBy)}</Text>
        {t.bibleReferences.length > 0 && <Text size="sm">Passages : {t.bibleReferences.join(' · ')}</Text>}
        {t.reviewNote && <Text size="sm">Note de validation : {t.reviewNote}</Text>}
        {t.description && (
          <Text size="sm" c="dimmed" mt="xs" style={{ whiteSpace: 'pre-line' }}>
            {t.description}
          </Text>
        )}
      </Stack>
      <Anchor component={Link} to={`/admin/audit-logs?entityType=teaching&entityId=${t.id}`} size="sm">
        Voir l’historique de cet enseignement
      </Anchor>
    </Stack>
  );
}
