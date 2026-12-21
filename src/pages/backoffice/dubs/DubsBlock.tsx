import { Alert, Badge, Button, Card, Divider, Group, Loader, NumberInput, Slider, Stack, Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconAlertCircle, IconAlertTriangle, IconLanguage } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/api/client';
import {
  type DubLanguage,
  type DubTrack,
  type DubsState,
  MAX_OFFSET_SEC,
  attachDub,
  deleteDub,
  dubsKey,
  durationTolerance,
  publishDub,
  setDubOffset,
  unpublishDub,
  useDubs,
} from '@/api/dubs';
import type { Media } from '@/api/types';
import { HlsPlayer } from '@/components/HlsPlayer';
import { MediaUploader } from '@/components/MediaUploader';
import { friendlyError } from '@/api/errors';
import { useT } from '@/i18n';
import { formatDuration } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';
import { AutoDubStart, AutoTrackPanel } from './AutoDub';

/** Durée d'un fichier audio local, lue dans le navigateur (null si illisible). */
function readLocalDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const el = new Audio();
    const done = (v: number | null) => {
      URL.revokeObjectURL(url);
      resolve(v);
    };
    el.preload = 'metadata';
    el.onloadedmetadata = () => done(Number.isFinite(el.duration) ? el.duration : null);
    el.onerror = () => done(null);
    el.src = url;
  });
}

/**
 * Bloc « Doublage » de la fiche d'un enseignement : une piste dans l'autre langue du message, lue
 * par une voix de synthèse (doublage automatique) ou enregistrée par l'église.
 */
export function DubsBlock({ teachingId, branchId }: { teachingId: string; branchId: string }) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const state = useDubs(teachingId);
  const s = state.data;

  const apply = (next: DubsState) => queryClient.setQueryData(dubsKey(teachingId), next);
  const refresh = () => queryClient.invalidateQueries({ queryKey: dubsKey(teachingId) });

  if (state.isLoading) return <Loader size="sm" />;
  if (!s) return null;
  if (!s.enabled) {
    return (
      <Text size="sm" c="dimmed">
        {t('dubs.soon')}
      </Text>
    );
  }

  const language: DubLanguage = s.originalLanguage === 'fr' ? 'en' : 'fr';
  const track = s.tracks.find((x) => x.language === language) ?? null;

  // Doublage automatique en place : la voix enregistrée n'est proposée qu'après sa suppression
  if (track?.source === 'AI') {
    return (
      <Card withBorder radius="md" p="sm">
        <Stack gap="sm">
          <Group gap="xs">
            <IconLanguage size={18} />
            <Text fw={600} size="sm">
              {t(`dubs.lang.${language}`)}
            </Text>
          </Group>
          <AutoTrackPanel teachingId={teachingId} track={track} state={s} onChange={apply} onRefresh={refresh} />
        </Stack>
      </Card>
    );
  }

  return (
    <Stack gap="sm">
      <Card withBorder radius="md" p="sm">
        <Stack gap="sm">
          <Group gap="xs">
            <IconLanguage size={18} />
            <Text fw={600} size="sm">
              {t(`dubs.lang.${language}`)}
            </Text>
          </Group>
          {!track && s.auto.enabled && (
            <>
              <AutoDubStart teachingId={teachingId} language={language} state={s} onDone={apply} />
              <Divider label={t('dubs.auto.or')} labelPosition="center" />
            </>
          )}
          <Text size="sm" c="dimmed">
            {t('dubs.explain')}
          </Text>
          {track && <TrackPanel key={track.offsetMs} teachingId={teachingId} track={track} onChange={apply} onRefresh={refresh} />}
          {(!track || track.status !== 'PROCESSING') && (
            <DubUpload
              teachingId={teachingId}
              branchId={branchId}
              language={language}
              mediaDurationSec={s.mediaDurationSec}
              replacing={Boolean(track)}
              onDone={apply}
            />
          )}
        </Stack>
      </Card>
    </Stack>
  );
}

function DubUpload({
  teachingId,
  branchId,
  language,
  mediaDurationSec,
  replacing,
  onDone,
}: {
  teachingId: string;
  branchId: string;
  language: DubLanguage;
  mediaDurationSec: number | null;
  replacing: boolean;
  onDone: (s: DubsState) => void;
}) {
  const { t } = useT();
  const [open, setOpen] = useState(!replacing);
  const [uploaded, setUploaded] = useState<Media | null>(null);
  const [localSec, setLocalSec] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Suivi du traitement du fichier envoyé (même clé que le téléverseur : cache partagé)
  const media = useQuery({
    queryKey: ['media', uploaded?.id],
    queryFn: () => api.get<Media>(`/media/${uploaded?.id}`),
    enabled: Boolean(uploaded),
    initialData: uploaded ?? undefined,
    refetchInterval: (q) => (q.state.data?.status === 'PROCESSING' || q.state.data?.status === 'UPLOADED' ? 3000 : false),
  });
  const m = media.data;

  const durationSec = localSec ?? m?.durationSec ?? null;
  const gap = mediaDurationSec !== null && durationSec !== null ? Math.abs(durationSec - mediaDurationSec) : null;
  const mismatch = gap !== null && mediaDurationSec !== null && gap > durationTolerance(mediaDurationSec);

  const attach = useMutation({
    mutationFn: (mediaId: string) => attachDub(teachingId, language, mediaId),
    onSuccess: (next) => {
      notifySuccess(t('dubs.attached'));
      setUploaded(null);
      setLocalSec(null);
      setOpen(false);
      onDone(next);
    },
    onError: (e) => setError(friendlyError(e) || t('dubs.attachError')),
  });

  // Rattachement automatique dès que le fichier est prêt, sauf écart de durée à confirmer
  const ready = m?.status === 'READY';
  useEffect(() => {
    if (ready && m && !mismatch && !attach.isPending && !attach.isError && !attach.isSuccess) attach.mutate(m.id);
  }, [ready, m, mismatch, attach]);

  if (!open) {
    return (
      <Group>
        <Button size="xs" variant="default" onClick={() => setOpen(true)}>
          {t('dubs.replace')}
        </Button>
      </Group>
    );
  }

  return (
    <Stack gap="xs">
      <MediaUploader
        branchId={branchId}
        kind="DUB"
        mediaId={uploaded?.id ?? null}
        compact
        onFileSelected={(f) => {
          setError(null);
          setLocalSec(null);
          void readLocalDuration(f).then(setLocalSec);
        }}
        onUploaded={(x) => {
          attach.reset();
          setUploaded(x);
        }}
      />
      {mediaDurationSec !== null && durationSec !== null && (
        <Text size="sm" c={mismatch ? 'orange.8' : 'dimmed'}>
          {t('dubs.durations', { dub: formatDuration(Math.round(durationSec)), media: formatDuration(Math.round(mediaDurationSec)) })}
        </Text>
      )}
      {mismatch && mediaDurationSec !== null && (
        <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} />}>
          <Stack gap="xs">
            <Text size="sm">
              {t('dubs.mismatch', {
                gap: Math.round(gap ?? 0),
                pct: Math.round(((gap ?? 0) / mediaDurationSec) * 100),
                tolerance: Math.round(durationTolerance(mediaDurationSec)),
              })}
            </Text>
            {ready && m && (
              <Group>
                <Button size="xs" variant="default" loading={attach.isPending} onClick={() => attach.mutate(m.id)}>
                  {t('dubs.attachAnyway')}
                </Button>
              </Group>
            )}
          </Stack>
        </Alert>
      )}
      {error && (
        <Alert color="orange" variant="light" icon={<IconAlertCircle size={18} />} withCloseButton onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {replacing && (
        <Group>
          <Button size="xs" variant="subtle" color="gray" onClick={() => setOpen(false)}>
            {t('common.cancel')}
          </Button>
        </Group>
      )}
    </Stack>
  );
}

function TrackPanel({
  teachingId,
  track,
  onChange,
  onRefresh,
}: {
  teachingId: string;
  track: DubTrack;
  onChange: (s: DubsState) => void;
  onRefresh: () => void;
}) {
  const { t } = useT();
  const language = track.language;
  const [offset, setOffset] = useState(track.offsetMs / 1000);

  const toggle = useMutation({
    mutationFn: (publish: boolean) => (publish ? publishDub(teachingId, language) : unpublishDub(teachingId, language)),
    onSuccess: (next, publish) => {
      notifySuccess(publish ? t('dubs.published_done') : t('dubs.unpublished_done'));
      onChange(next);
    },
    onError: notifyError,
  });
  const remove = useMutation({
    mutationFn: () => deleteDub(teachingId, language),
    onSuccess: (next) => {
      notifySuccess(t('dubs.deleted'));
      onChange(next);
      onRefresh();
    },
    onError: notifyError,
  });
  const retime = useMutation({
    mutationFn: () => setDubOffset(teachingId, language, Math.round(offset * 10) * 100),
    onSuccess: (next) => {
      notifySuccess(t('dubs.offsetStarted'));
      onChange(next);
    },
    onError: notifyError,
  });

  const confirmDelete = () =>
    modals.openConfirmModal({
      title: t('dubs.deleteTitle'),
      children: <Text size="sm">{t('dubs.deleteText')}</Text>,
      labels: { confirm: t('dubs.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () => remove.mutate(),
    });

  const busy = track.status === 'PROCESSING';
  const dirty = Math.round(offset * 1000) !== track.offsetMs;

  return (
    <Stack gap="xs">
      <Group gap="xs">
        {busy && <Loader size="xs" />}
        <Badge variant="light" color={track.status === 'READY' ? 'green' : track.status === 'FAILED' ? 'red' : 'blue'}>
          {t(`dubs.status.${track.status}`)}
        </Badge>
        {track.status === 'READY' && (
          <Badge variant="light" color={track.published ? 'green' : 'yellow'}>
            {track.published ? t('dubs.published') : t('dubs.withdrawn')}
          </Badge>
        )}
        {track.durationSec !== null && (
          <Text size="xs" c="dimmed">
            {formatDuration(Math.round(track.durationSec))}
          </Text>
        )}
      </Group>
      {track.status === 'FAILED' && (
        <Alert color="orange" variant="light" icon={<IconAlertCircle size={18} />}>
          {track.error ? t('dubs.failedReason', { reason: track.error }) : t('dubs.status.FAILED')}
        </Alert>
      )}

      {track.status === 'READY' && track.previewUrl && (
        <Stack gap="xs">
          <HlsPlayer key={track.updatedAt} src={track.previewUrl} video={track.previewUrl.includes('-video/')} />
          <Text size="xs" c="dimmed">
            {t('dubs.previewHint')}
          </Text>
        </Stack>
      )}

      {track.status !== 'PROCESSING' && track.status === 'READY' && (
        <Stack gap={6}>
          <Text size="sm" fw={500}>
            {t('dubs.offset')}
          </Text>
          <Text size="xs" c="dimmed">
            {t('dubs.offsetHelp')}
          </Text>
          <Group align="center" wrap="nowrap">
            <Slider
              style={{ flex: 1 }}
              min={-MAX_OFFSET_SEC}
              max={MAX_OFFSET_SEC}
              step={0.1}
              value={offset}
              onChange={setOffset}
              label={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} s`}
              aria-label={t('dubs.offset')}
            />
            <NumberInput
              w={110}
              size="xs"
              min={-MAX_OFFSET_SEC}
              max={MAX_OFFSET_SEC}
              step={0.1}
              decimalScale={1}
              fixedDecimalScale
              suffix=" s"
              allowNegative
              value={offset}
              onChange={(v) => setOffset(typeof v === 'number' ? Math.max(-MAX_OFFSET_SEC, Math.min(MAX_OFFSET_SEC, v)) : 0)}
              aria-label={t('dubs.offset')}
            />
            <Button size="xs" disabled={!dirty} loading={retime.isPending} onClick={() => retime.mutate()}>
              {t('dubs.apply')}
            </Button>
          </Group>
          <Text size="xs" c="dimmed">
            {t('dubs.offsetWait')}
          </Text>
        </Stack>
      )}
      {busy && (
        <Text size="sm" c="dimmed">
          {t('dubs.processingHint')}
        </Text>
      )}

      {!busy && (
        <Group gap="xs">
          {track.status === 'READY' && (
            <Button
              size="xs"
              variant={track.published ? 'subtle' : 'filled'}
              color={track.published ? 'gray' : undefined}
              loading={toggle.isPending}
              onClick={() => toggle.mutate(!track.published)}
            >
              {track.published ? t('dubs.unpublish') : t('dubs.publish')}
            </Button>
          )}
          <Button size="xs" variant="subtle" color="red" loading={remove.isPending} onClick={confirmDelete}>
            {t('dubs.delete')}
          </Button>
        </Group>
      )}
    </Stack>
  );
}
