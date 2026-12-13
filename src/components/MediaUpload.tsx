import { Group, Progress, Stack, Text } from '@mantine/core';
import { Dropzone } from '@mantine/dropzone';
import { IconMovie, IconMusic, IconPhoto, IconUpload, IconX } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/client';
import type { Media } from '@/api/types';
import { formatBytes, formatDuration } from '@/utils/format';
import { mediaStatusLabels } from '@/utils/labels';
import { notifyError } from '@/utils/notify';
import { StatusBadge } from './StatusBadge';

const AUDIO_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm', 'audio/flac'];
const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska', 'video/x-m4v'];

const config = {
  /** Prédication : audio ou vidéo, la nature est déduite du fichier */
  SERMON: {
    accept: [...AUDIO_TYPES, ...VIDEO_TYPES],
    maxSize: 1024 * 1024 * 1024,
    icon: IconMovie,
    hint: 'Audio (MP3, M4A…) jusqu’à 300 Mo, ou vidéo (MP4, MOV…) jusqu’à 1 Go',
  },
  AUDIO: {
    accept: ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm', 'audio/flac'],
    maxSize: 300 * 1024 * 1024,
    icon: IconMusic,
    hint: 'MP3, M4A, WAV… jusqu’à 300 Mo',
  },
  IMAGE: {
    accept: ['image/jpeg', 'image/png', 'image/webp'],
    maxSize: 5 * 1024 * 1024,
    icon: IconPhoto,
    hint: 'JPEG, PNG ou WebP, jusqu’à 5 Mo',
  },
} as const;

/** Envoi d'un fichier puis suivi de son traitement (l'audio est compressé côté serveur). */
export function MediaUpload({
  branchId,
  kind,
  mediaId,
  onUploaded,
  label,
}: {
  branchId: string;
  kind: 'SERMON' | 'AUDIO' | 'IMAGE';
  mediaId: string | null;
  onUploaded: (media: Media) => void;
  label: string;
}) {
  const [uploading, setUploading] = useState(false);
  const { accept, maxSize, icon: Icon, hint } = config[kind];

  const media = useQuery({
    queryKey: ['media', mediaId],
    queryFn: () => api.get<Media>(`/media/${mediaId}`),
    enabled: Boolean(mediaId),
    // Suivi du traitement : interroge toutes les 2 s tant que l'audio est en cours
    refetchInterval: (q) => (q.state.data?.status === 'PROCESSING' ? 2000 : false),
  });

  const upload = async (file: File) => {
    const form = new FormData();
    form.append('kind', kind === 'SERMON' ? (file.type.startsWith('video/') ? 'VIDEO' : 'AUDIO') : kind);
    form.append('file', file);
    setUploading(true);
    try {
      onUploaded(await api.upload<Media>(`/branches/${branchId}/media`, form));
    } catch (error) {
      notifyError(error);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Stack gap="xs">
      <Text size="sm" fw={500}>
        {label}
      </Text>
      <Dropzone
        onDrop={(files) => files[0] && void upload(files[0])}
        onReject={() => notifyError(new Error(`Fichier refusé : ${hint}.`))}
        accept={accept as unknown as string[]}
        maxSize={maxSize}
        maxFiles={1}
        loading={uploading}
      >
        <Group justify="center" gap="md" mih={80} style={{ pointerEvents: 'none' }}>
          <Dropzone.Accept>
            <IconUpload size={32} />
          </Dropzone.Accept>
          <Dropzone.Reject>
            <IconX size={32} />
          </Dropzone.Reject>
          <Dropzone.Idle>
            <Icon size={32} stroke={1.5} />
          </Dropzone.Idle>
          <div>
            <Text size="sm">{mediaId ? 'Remplacer le fichier' : 'Glissez un fichier ou cliquez pour choisir'}</Text>
            <Text size="xs" c="dimmed">
              {hint}
            </Text>
          </div>
        </Group>
      </Dropzone>
      {media.data && (
        <Group justify="space-between">
          <Text size="sm" truncate maw={320}>
            {media.data.kind === 'VIDEO' ? 'Vidéo' : media.data.kind === 'AUDIO' ? 'Audio' : ''} {media.data.originalName} · {formatBytes(media.data.sizeBytes)}
            {media.data.durationSec ? ` · ${formatDuration(media.data.durationSec)}` : ''}
          </Text>
          <StatusBadge value={mediaStatusLabels[media.data.status]} />
        </Group>
      )}
      {media.data?.status === 'PROCESSING' && (
        <>
          <Progress value={100} animated size="sm" />
          <Text size="xs" c="dimmed">
            {media.data.kind === 'VIDEO' ? 'Compression de la vidéo : quelques minutes selon sa durée.' : 'Compression de l’audio…'}
          </Text>
        </>
      )}
      {media.data?.status === 'FAILED' && (
        <Text size="sm" c="red">
          {media.data.error}
        </Text>
      )}
    </Stack>
  );
}
