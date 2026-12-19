import { friendlyError } from '@/api/errors';
import { Alert, Button, Group, Paper, Progress, Stack, Text, ThemeIcon } from '@mantine/core';
import { Dropzone } from '@mantine/dropzone';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconHourglassHigh,
  IconMovie,
  IconMusic,
  IconPhoto,
  IconRefresh,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useRef, useState } from 'react';
import { api, type UploadProgress } from '@/api/client';
import type { Media } from '@/api/types';
import { t as translate, useT } from '@/i18n';
import { formatBytes, formatDuration } from '@/utils/format';
import { mediaKindLabels } from '@/utils/labels';
import { notifyError } from '@/utils/notify';

const AUDIO_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm', 'audio/flac'];
const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska', 'video/x-m4v'];
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const MB = 1024 * 1024;

const config = {
  /** Prédication : audio ou vidéo, la nature est déduite du fichier */
  SERMON: {
    accept: [...AUDIO_TYPES, ...VIDEO_TYPES],
    maxSize: 1024 * MB,
    hint: 'uploader.sermonHint',
    choose: 'uploader.sermonChoose',
  },
  /** Piste de doublage : audio seul (mêmes limites que l'audio d'un enseignement) */
  DUB: {
    accept: ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/wav', 'audio/x-wav'],
    maxSize: 1024 * MB,
    hint: 'uploader.dubHint',
    choose: 'uploader.dubChoose',
  },
  IMAGE: {
    accept: IMAGE_TYPES,
    maxSize: 5 * MB,
    hint: 'uploader.imageHint',
    choose: 'uploader.imageChoose',
  },
} as const;

function remaining(sec: number | null) {
  if (sec === null) return translate('uploader.remainingComputing');
  if (sec < 60) return translate('uploader.remainingSec', { n: Math.max(1, sec) });
  return translate('uploader.remainingMin', { n: Math.round(sec / 60) });
}

/**
 * Grande zone d'envoi pour des utilisateurs peu habitués à l'informatique :
 * bouton « Choisir un fichier » bien visible, formats en clair, barre de progression
 * avec pourcentage et temps restant, puis suivi du traitement côté serveur.
 */
export function MediaUploader({
  branchId,
  kind,
  mediaId,
  onUploaded,
  compact = false,
  onFileSelected,
  onProgress,
  buttonId,
  extraActions,
}: {
  branchId: string;
  kind: 'SERMON' | 'IMAGE' | 'DUB';
  mediaId: string | null;
  onUploaded: (media: Media) => void;
  compact?: boolean;
  /** Fichier choisi (avant l'envoi) : écoute immédiate depuis l'ordinateur */
  onFileSelected?: (file: File) => void;
  /** Progression de l'envoi (null : aucun envoi en cours) */
  onProgress?: (progress: UploadProgress | null, fileName: string | null) => void;
  /** Identifiant du bouton principal (lien « Corriger » depuis le récapitulatif) */
  buttonId?: string;
  /** Autre façon d'ajouter un fichier, sous le bouton principal (ex : médiathèque) */
  extraActions?: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const openRef = useRef<() => void>(null);
  const { t } = useT();
  const { accept, maxSize } = config[kind];
  const hint = t(config[kind].hint);
  const choose = t(config[kind].choose);

  const media = useQuery({
    queryKey: ['media', mediaId],
    queryFn: () => api.get<Media>(`/media/${mediaId}`),
    enabled: Boolean(mediaId),
    // Suivi du traitement : toutes les 3 s tant que le fichier est en préparation
    refetchInterval: (q) => (q.state.data?.status === 'PROCESSING' || q.state.data?.status === 'UPLOADED' ? 3000 : false),
  });

  const upload = async (file: File) => {
    const form = new FormData();
    form.append('kind', kind === 'SERMON' ? (file.type.startsWith('video/') ? 'VIDEO' : 'AUDIO') : kind === 'DUB' ? 'AUDIO' : 'IMAGE');
    if (kind === 'DUB') form.append('purpose', 'DUBBING');
    form.append('file', file);
    abort.current = new AbortController();
    setError(null);
    setFileName(file.name);
    onFileSelected?.(file);
    const start = { loaded: 0, total: file.size, percent: 0, remainingSec: null };
    setProgress(start);
    onProgress?.(start, file.name);
    try {
      const m = await api.uploadWithProgress<Media>(
        `/branches/${branchId}/media`,
        form,
        (p) => {
          setProgress(p);
          onProgress?.(p, file.name);
        },
        abort.current.signal,
      );
      queryClient.setQueryData(['media', m.id], m);
      onUploaded(m);
      // Lien d'écoute du fichier envoyé
      void queryClient.invalidateQueries({ queryKey: ['media', m.id] });
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setProgress(null);
      onProgress?.(null, null);
      abort.current = null;
    }
  };

  const reject = (files: readonly { file: File; errors: readonly { code: string }[] }[]) => {
    const f = files[0];
    if (!f) return;
    const tooBig = f.errors.some((e) => e.code === 'file-too-large');
    setError(
      tooBig
        ? t('uploader.tooBig', { size: formatBytes(f.file.size), hint })
        : t('uploader.badType', { hint }),
    );
  };

  const m = media.data;
  const KindIcon = kind === 'IMAGE' ? IconPhoto : m?.kind === 'VIDEO' ? IconMovie : IconMusic;

  return (
    <Stack gap="sm">
      {progress ? (
        <Paper withBorder radius="lg" p="lg">
          <Stack gap="xs">
            <Group justify="space-between" wrap="nowrap">
              <Text fw={600} truncate>
                {t('uploader.sending', { name: fileName })}
              </Text>
              <Text fw={700} size="lg" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {t('uploader.percent', { n: progress.percent })}
              </Text>
            </Group>
            <Progress value={progress.percent} size="xl" radius="xl" animated striped aria-label={t('uploader.progressLabel')} />
            <Group justify="space-between">
              <Text size="sm" c="dimmed">
                {t('uploader.progressOf', { loaded: formatBytes(progress.loaded), total: formatBytes(progress.total), remaining: remaining(progress.remainingSec) })}
              </Text>
              <Button variant="subtle" color="gray" size="sm" leftSection={<IconX size={16} />} onClick={() => abort.current?.abort()}>
                {t('common.cancel')}
              </Button>
            </Group>
            <Text size="sm" c="dimmed">
              {t('uploader.keepOpen')}
            </Text>
          </Stack>
        </Paper>
      ) : (
        <Dropzone
          openRef={openRef}
          onDrop={(files) => files[0] && void upload(files[0])}
          onReject={reject}
          accept={accept as unknown as string[]}
          maxSize={maxSize}
          maxFiles={1}
          radius="lg"
          activateOnClick={false}
          p={compact ? 'md' : 'xl'}
          style={{ borderWidth: 2 }}
        >
          <Stack align="center" gap="sm" py={compact ? 0 : 'md'} ta="center">
            <Dropzone.Accept>
              <IconUpload size={48} color="var(--mantine-color-blue-6)" />
            </Dropzone.Accept>
            <Dropzone.Reject>
              <IconX size={48} color="var(--mantine-color-red-6)" />
            </Dropzone.Reject>
            <Dropzone.Idle>
              <ThemeIcon size={compact ? 48 : 64} radius="xl" variant="light">
                <KindIcon size={compact ? 26 : 34} stroke={1.5} />
              </ThemeIcon>
            </Dropzone.Idle>
            <Button id={buttonId} size="lg" leftSection={<IconUpload size={20} />} onClick={() => openRef.current?.()} style={{ pointerEvents: 'all' }}>
              {mediaId ? t('uploader.replaceFile') : choose}
            </Button>
            {extraActions && <div style={{ pointerEvents: 'all' }}>{extraActions}</div>}
            <Text size="sm" c="dimmed" maw={420}>
              {t('uploader.orDrop', { hint })}
            </Text>
          </Stack>
        </Dropzone>
      )}

      {error && (
        <Alert color="orange" variant="light" radius="lg" icon={<IconAlertTriangle size={18} />} withCloseButton onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {m && !progress && (
        <Paper radius="lg" p="md" bg="var(--app-surface-muted)">
          <Group wrap="nowrap" align="flex-start" gap="md">
            {m.status === 'READY' ? (
              <IconCircleCheck size={28} color="var(--mantine-color-green-7)" style={{ flexShrink: 0 }} />
            ) : m.status === 'FAILED' ? (
              <IconAlertTriangle size={28} color="var(--mantine-color-orange-7)" style={{ flexShrink: 0 }} />
            ) : (
              <IconHourglassHigh size={28} color="var(--mantine-color-blue-6)" style={{ flexShrink: 0 }} />
            )}
            <Stack gap={4} style={{ minWidth: 0, flex: 1 }}>
              <Text fw={600} truncate>
                {m.originalName ?? t('uploader.uploadedFile')}
              </Text>
              <Text size="sm" c="dimmed">
                {mediaKindLabels[m.kind === 'VIDEO' || m.kind === 'AUDIO' ? m.kind : 'IMAGE']} · {formatBytes(m.sizeBytes)}
                {m.durationSec ? ` · ${formatDuration(m.durationSec)}` : ''}
              </Text>
              {(m.status === 'PROCESSING' || m.status === 'UPLOADED') && (
                <>
                  <Progress value={100} animated size="sm" radius="xl" mt={4} />
                  <Text size="sm">
                    {m.kind === 'VIDEO' ? t('uploader.preparingVideo') : t('uploader.preparingAudio')}
                  </Text>
                </>
              )}
              {m.status === 'READY' && kind === 'SERMON' && (
                <Text size="sm" c="green.8">
                  {t('uploader.ready')}
                </Text>
              )}
              {m.status === 'FAILED' && (
                <Text size="sm" c="orange.8">
                  {t('uploader.failed', { error: m.error ?? t('uploader.unreadable') })}
                </Text>
              )}
            </Stack>
            {m.status === 'FAILED' && (
              <Button
                variant="light"
                color="orange"
                leftSection={<IconRefresh size={16} />}
                onClick={() =>
                  api.post<Media>(`/media/${m.id}/retry`).then(() => media.refetch(), notifyError)
                }
              >
                {t('common.retry')}
              </Button>
            )}
          </Group>
        </Paper>
      )}
    </Stack>
  );
}
