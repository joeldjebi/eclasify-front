import { ActionIcon, Alert, Button, Collapse, Group, Progress, Select, Stack, Text, Textarea, TextInput, ThemeIcon, Tooltip } from '@mantine/core';
import { Dropzone, type FileRejection } from '@mantine/dropzone';
import {
  IconAlertTriangle,
  IconArrowDown,
  IconArrowUp,
  IconBulb,
  IconChevronDown,
  IconCircleCheck,
  IconCloudUpload,
  IconFileDescription,
  IconGripVertical,
  IconMovie,
  IconMusic,
  IconRefresh,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { useState } from 'react';
import { ContentLanguageField } from '@/components/ContentLanguageField';
import { formatBytes, formatDuration } from '@/utils/format';
import { languageLabel } from '@/utils/languages';
import classes from './batch.module.css';
import { PreviewPlayer } from './PreviewPlayer';
import { formatPlanned, overrideToIso, plannedDates } from './schedule';
import { EPISODE_SUMMARY_MAX } from '../teaching-editor/useTeachingEditor';
import { type Episode, MAX_VIDEO_BYTES, type SeriesBatch } from './useSeriesBatch';

const AUDIO_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm', 'audio/flac'];
const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska', 'video/x-m4v'];

/** Étape 2 « Les épisodes » : dépôt de plusieurs fichiers, écoute, ordre et détails de chaque épisode. */
export function EpisodesStep({
  batch,
  isManager,
  preacherOptions,
  defaultPreacherLabel,
  tz,
  focusKey,
}: {
  batch: SeriesBatch;
  isManager: boolean;
  preacherOptions: { value: string; label: string }[];
  defaultPreacherLabel: string;
  tz: string;
  /** Épisode à mettre en évidence (lien depuis « Vérifier et envoyer ») */
  focusKey: string | null;
}) {
  const { episodes, series } = batch;
  const [rejected, setRejected] = useState<string | null>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const planned = plannedDates(batch.plan, episodes.length, tz);
  const accept = series.format === 'VIDEO' ? [...VIDEO_TYPES, ...AUDIO_TYPES] : [...AUDIO_TYPES, ...VIDEO_TYPES];

  const onReject = (files: FileRejection[]) => {
    const names = files.map((f) => `« ${f.file.name} »`).join(', ');
    setRejected(
      files.some((f) => f.errors.some((e) => e.code === 'file-too-large'))
        ? `Certains fichiers sont trop lourds (${names}) : 300 Mo par audio et 1 Go par vidéo au maximum.`
        : `Ces fichiers ne sont pas des audios ou des vidéos acceptés : ${names}. Formats possibles : MP3, M4A, WAV, OGG, MP4, MOV, WebM.`,
    );
  };

  return (
    <Stack gap="lg">
      <Dropzone
        onDrop={(files) => {
          setRejected(null);
          batch.addFiles(files);
        }}
        onReject={onReject}
        accept={accept}
        maxSize={MAX_VIDEO_BYTES}
        multiple
        radius="lg"
        p="lg"
        style={{ borderWidth: 2 }}
        aria-label="Déposer des fichiers audio ou vidéo"
      >
        <Stack align="center" gap="xs" ta="center" style={{ pointerEvents: 'none' }}>
          <Dropzone.Accept>
            <IconUpload size={44} color="var(--mantine-color-blue-6)" />
          </Dropzone.Accept>
          <Dropzone.Reject>
            <IconX size={44} color="var(--mantine-color-orange-6)" />
          </Dropzone.Reject>
          <Dropzone.Idle>
            <ThemeIcon size={56} radius="xl" variant="light">
              {series.format === 'VIDEO' ? <IconMovie size={30} stroke={1.5} /> : <IconMusic size={30} stroke={1.5} />}
            </ThemeIcon>
          </Dropzone.Idle>
          <Text fw={700} size="lg">
            Glissez ici tous les fichiers de la série
          </Text>
          <Button size="md" leftSection={<IconUpload size={18} />} style={{ pointerEvents: 'all' }} component="span">
            Ajouter des fichiers
          </Button>
          <Text size="sm" c="dimmed" maw={480}>
            Vous pouvez en choisir plusieurs d’un coup. L’envoi démarre aussitôt, en arrière-plan : continuez à remplir pendant ce temps.
          </Text>
        </Stack>
      </Dropzone>

      <Group gap="xs" className={classes.tip} wrap="nowrap">
        <IconBulb size={18} color="var(--app-accent-text)" style={{ flexShrink: 0 }} />
        <Text size="sm">
          Astuce : nommez vos fichiers <b>01-…</b>, <b>02-…</b> pour les ranger automatiquement. Le titre est repris du nom du fichier ; vous pouvez le
          changer.
        </Text>
      </Group>

      {rejected && (
        <Alert color="orange" radius="lg" icon={<IconAlertTriangle size={18} />} withCloseButton onClose={() => setRejected(null)}>
          {rejected}
        </Alert>
      )}
      {batch.lostFiles.length > 0 && (
        <Alert color="orange" radius="lg" icon={<IconAlertTriangle size={18} />} withCloseButton onClose={batch.dismissLostFiles}>
          L’envoi de ces fichiers n’était pas terminé quand vous avez quitté la page : ajoutez-les à nouveau. {batch.lostFiles.join(', ')}
        </Alert>
      )}

      {episodes.length > 0 && <DescriptionProgress episodes={episodes} />}

      {episodes.length === 0 ? (
        <Text c="dimmed" ta="center" py="md">
          Aucun épisode pour l’instant.
        </Text>
      ) : (
        <Stack gap="sm" aria-label="Épisodes, dans l’ordre de publication">
          {episodes.map((e, i) => (
            <EpisodeCard
              key={e.key}
              episode={e}
              index={i}
              count={episodes.length}
              batch={batch}
              isManager={isManager}
              preacherOptions={preacherOptions}
              defaultPreacherLabel={defaultPreacherLabel}
              plannedLabel={(() => {
                const iso = overrideToIso(e.dateOverride, tz) ?? planned[i];
                return iso ? formatPlanned(iso, tz) : null;
              })()}
              attention={focusKey === e.key}
              dragging={dragKey === e.key}
              over={overKey === e.key && dragKey !== e.key}
              onDragStart={() => setDragKey(e.key)}
              onDragEnter={() => setOverKey(e.key)}
              onDragEnd={() => {
                setDragKey(null);
                setOverKey(null);
              }}
              onDrop={() => {
                if (dragKey) batch.moveEpisode(dragKey, i);
                setDragKey(null);
                setOverKey(null);
              }}
            />
          ))}
        </Stack>
      )}
    </Stack>
  );
}

function EpisodeCard({
  episode: e,
  index,
  count,
  batch,
  isManager,
  preacherOptions,
  defaultPreacherLabel,
  plannedLabel,
  attention,
  dragging,
  over,
  onDragStart,
  onDragEnter,
  onDragEnd,
  onDrop,
}: {
  episode: Episode;
  index: number;
  count: number;
  batch: SeriesBatch;
  isManager: boolean;
  preacherOptions: { value: string; label: string }[];
  defaultPreacherLabel: string;
  plannedLabel: string | null;
  attention: boolean;
  dragging: boolean;
  over: boolean;
  onDragStart: () => void;
  onDragEnter: () => void;
  onDragEnd: () => void;
  onDrop: () => void;
}) {
  const [more, setMore] = useState(Boolean(e.preacherId || e.dateOverride));
  const [draggable, setDraggable] = useState(false);
  const n = index + 1;
  const titleMissing = e.title.trim().length < 2;
  const label = e.title.trim() || `Épisode ${n}`;
  const set = (patch: Partial<Episode>) => batch.patchEpisode(e.key, patch);

  return (
    <div
      id={`episode-${e.key}`}
      className={classes.episode}
      data-dragging={dragging || undefined}
      data-over={over || undefined}
      data-attention={attention || undefined}
      draggable={draggable}
      onDragStart={(ev) => {
        ev.dataTransfer.effectAllowed = 'move';
        onDragStart();
      }}
      onDragEnter={onDragEnter}
      onDragOver={(ev) => ev.preventDefault()}
      onDrop={(ev) => {
        ev.preventDefault();
        onDrop();
      }}
      onDragEnd={() => {
        setDraggable(false);
        onDragEnd();
      }}
      role="group"
      aria-label={`Épisode ${n} sur ${count}`}
    >
      <Stack gap="sm">
        <Group gap="sm" wrap="wrap" align="flex-start">
          <Tooltip label="Glisser pour changer l’ordre">
            <span className={classes.handle} onMouseDown={() => setDraggable(true)} onMouseUp={() => setDraggable(false)} aria-hidden style={{ marginTop: 8 }}>
              <IconGripVertical size={20} />
            </span>
          </Tooltip>
          <span className={classes.number} aria-hidden style={{ marginTop: 2 }}>
            {n}
          </span>
          <TextInput
            id={`episode-title-${e.key}`}
            aria-label={`Titre de l’épisode ${n}`}
            placeholder="Titre de l’épisode"
            size="md"
            maxLength={200}
            style={{ flex: '1 1 260px', minWidth: 0 }}
            value={e.title}
            onChange={(ev) => set({ title: ev.currentTarget.value })}
            error={titleMissing ? 'Donnez un titre à cet épisode (au moins 2 lettres).' : undefined}
          />
          <Group gap={4} wrap="nowrap">
            <ActionIcon variant="subtle" color="gray" size="lg" disabled={index === 0} onClick={() => batch.moveEpisode(e.key, index - 1)} aria-label={`Monter l’épisode ${n}`}>
              <IconArrowUp size={18} />
            </ActionIcon>
            <ActionIcon variant="subtle" color="gray" size="lg" disabled={index === count - 1} onClick={() => batch.moveEpisode(e.key, index + 1)} aria-label={`Descendre l’épisode ${n}`}>
              <IconArrowDown size={18} />
            </ActionIcon>
            <ActionIcon variant="subtle" color="gray" size="lg" onClick={() => batch.removeEpisode(e.key)} aria-label={`Retirer l’épisode ${n}`}>
              <IconTrash size={18} />
            </ActionIcon>
          </Group>
        </Group>

        <Group gap="xs" c="dimmed" wrap="wrap" pl={{ base: 0, lg: 72 }}>
          {e.kind === 'VIDEO' ? <IconMovie size={16} /> : <IconMusic size={16} />}
          <Text size="sm" truncate maw={260}>
            {e.fileName}
          </Text>
          <Text size="sm">· {e.sizeBytes ? formatBytes(e.sizeBytes) : '—'}</Text>
          {e.durationSec ? <Text size="sm">· {formatDuration(e.durationSec)}</Text> : null}
        </Group>

        <Stack gap="sm" pl={{ base: 0, lg: 72 }}>
          <div>
            <Textarea
              id={`episode-desc-${e.key}`}
              aria-label={`Petite description de l’épisode ${n}`}
              placeholder="En une ou deux phrases, de quoi parle ce message ?"
              autosize
              minRows={2}
              maxRows={5}
              maxLength={EPISODE_SUMMARY_MAX}
              value={e.description}
              onChange={(ev) => set({ description: ev.currentTarget.value })}
            />
            <Text size="xs" c={e.description.length >= EPISODE_SUMMARY_MAX ? 'orange.8' : 'dimmed'} ta="right" mt={2}>
              {e.description.trim() ? `${e.description.length} / ${EPISODE_SUMMARY_MAX}` : 'Petite description facultative, mais conseillée'}
            </Text>
          </div>
          <UploadLine episode={e} onRetry={() => batch.retryUpload(e.key)} />
          {e.previewUrl && <PreviewPlayer id={e.key} src={e.previewUrl} kind={e.kind} label={label} />}
          <Button
            variant="subtle"
            size="sm"
            px={6}
            style={{ alignSelf: 'flex-start' }}
            rightSection={<IconChevronDown size={16} style={{ transform: more ? 'rotate(180deg)' : undefined, transition: 'transform 150ms' }} />}
            onClick={() => setMore((m) => !m)}
            aria-expanded={more}
          >
            {more ? 'Moins d’options' : 'Plus d’options'}
          </Button>
          <Collapse expanded={more}>
            <Stack gap="md">
              {isManager && (
                <Select
                  label="Prédicateur"
                  description="À changer seulement si ce n’est pas le prédicateur de la série."
                  data={[{ value: '', label: `Comme la série (${defaultPreacherLabel})` }, ...preacherOptions]}
                  value={e.preacherId ?? ''}
                  onChange={(v) => set({ preacherId: v || null })}
                  allowDeselect={false}
                />
              )}
              <TextInput
                type="datetime-local"
                label="Date de publication particulière"
                description={plannedLabel && !e.dateOverride ? `Sinon : ${plannedLabel} (calendrier de l’étape 3).` : 'Facultatif. Sinon, selon le calendrier choisi à l’étape 3.'}
                value={e.dateOverride ?? ''}
                onChange={(ev) => set({ dateOverride: ev.currentTarget.value || null })}
                rightSection={
                  e.dateOverride ? (
                    <ActionIcon variant="subtle" color="gray" onClick={() => set({ dateOverride: null })} aria-label="Effacer la date">
                      <IconX size={16} />
                    </ActionIcon>
                  ) : null
                }
              />
              <ContentLanguageField
                id={`episode-language-${e.key}`}
                label="Langue de l’épisode"
                description={`Par défaut, celle de la série (${languageLabel(batch.series.language)}).`}
                value={e.language ?? batch.series.language}
                onChange={(language) => set({ language: language === batch.series.language ? null : language })}
              />
            </Stack>
          </Collapse>
        </Stack>
      </Stack>
    </div>
  );
}

/** « 3 / 8 épisodes avec une description », et un lien vers le prochain épisode à compléter. */
function DescriptionProgress({ episodes }: { episodes: Episode[] }) {
  const done = episodes.filter((e) => e.description.trim()).length;
  const nextMissing = episodes.find((e) => !e.description.trim());
  return (
    <Group justify="space-between" gap="sm" wrap="wrap" className={classes.tip}>
      <Group gap="sm" wrap="nowrap" style={{ flex: '1 1 260px' }}>
        <IconFileDescription size={18} color="var(--app-accent-text)" style={{ flexShrink: 0 }} />
        <div style={{ flex: 1 }}>
          <Text size="sm" fw={600}>
            {done} / {episodes.length} épisode{episodes.length > 1 ? 's' : ''} avec une description
          </Text>
          <Progress value={(done * 100) / episodes.length} size="sm" radius="xl" mt={4} aria-hidden />
        </div>
      </Group>
      {nextMissing ? (
        <Button
          size="xs"
          variant="white"
          onClick={() => {
            const el = document.getElementById(`episode-desc-${nextMissing.key}`);
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el?.focus({ preventScroll: true });
          }}
        >
          Compléter le suivant
        </Button>
      ) : (
        <Text size="sm" c="green.8">
          Merci, chaque épisode a sa description !
        </Text>
      )}
    </Group>
  );
}

function remaining(sec: number | null | undefined) {
  if (sec === null || sec === undefined) return '';
  if (sec < 60) return ` · environ ${Math.max(1, sec)} s`;
  return ` · environ ${Math.round(sec / 60)} min`;
}

/** État de l'envoi d'un épisode : en attente, en cours, envoyé, ou à réessayer. */
function UploadLine({ episode: e, onRetry }: { episode: Episode; onRetry: () => void }) {
  const u = e.upload;
  if (u.state === 'queued')
    return (
      <Group gap={6} c="dimmed">
        <IconCloudUpload size={16} />
        <Text size="sm">En attente d’envoi (2 fichiers à la fois)…</Text>
      </Group>
    );
  if (u.state === 'uploading')
    return (
      <Stack gap={4}>
        <Group justify="space-between">
          <Text size="sm">
            Envoi en cours{remaining(u.remainingSec)}
          </Text>
          <Text size="sm" fw={700} style={{ fontVariantNumeric: 'tabular-nums' }}>
            {u.percent} %
          </Text>
        </Group>
        <Progress value={u.percent} size="md" radius="xl" animated striped aria-label={`Envoi de « ${e.fileName} »`} />
      </Stack>
    );
  if (u.state === 'error')
    return (
      <Alert color="orange" variant="light" radius="md" p="xs" icon={<IconAlertTriangle size={16} />}>
        <Group justify="space-between" gap="xs" wrap="wrap">
          <Text size="sm" style={{ flex: 1, minWidth: 180 }}>
            {u.error ?? 'L’envoi n’a pas abouti.'}
          </Text>
          {e.file && !/lourd/.test(u.error ?? '') && (
            <Button size="xs" variant="white" leftSection={<IconRefresh size={14} />} onClick={onRetry}>
              Réessayer
            </Button>
          )}
        </Group>
      </Alert>
    );
  return (
    <Group gap={6} c="green.8" wrap="nowrap" align="flex-start">
      <IconCircleCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} />
      <Text size="sm">
        Envoyé
        {e.mediaStatus === 'PROCESSING' || e.mediaStatus === 'UPLOADED' ? ' · préparation pour l’application en cours' : ''}
      </Text>
      {e.mediaStatus === 'FAILED' && (
        <Text size="sm" c="orange.8">
          · ce fichier n’a pas pu être lu : retirez-le et envoyez-en un autre.
        </Text>
      )}
    </Group>
  );
}
