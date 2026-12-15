import { Anchor, Card, Divider, Group, Progress, Stack, Text, Title } from '@mantine/core';
import { IconAlertCircle, IconCheck, IconCloudUpload } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { formatDuration } from '@/utils/format';
import { languageLabel } from '@/utils/languages';
import classes from './batch.module.css';
import type { SaveStatus, SeriesBatch } from './useSeriesBatch';

/** « Brouillon enregistré à 14:32 », « Enregistrement… », ou un message rassurant avec réessai. */
export function DraftSaveIndicator({ save, onRetry }: { save: SaveStatus; onRetry: () => void }) {
  if (save.state === 'saving')
    return (
      <Group gap={6} c="dimmed" aria-live="polite">
        <IconCloudUpload size={16} />
        <Text size="sm">Enregistrement…</Text>
      </Group>
    );
  if (save.state === 'error')
    return (
      <Group gap={6} c="orange.8" aria-live="polite" wrap="nowrap">
        <IconAlertCircle size={16} style={{ flexShrink: 0 }} />
        <Text size="sm">
          Brouillon pas encore enregistré, vos saisies sont gardées ici.{' '}
          <Anchor component="button" type="button" size="sm" fw={600} onClick={onRetry}>
            Réessayer
          </Anchor>
        </Text>
      </Group>
    );
  if (save.at)
    return (
      <Group gap={6} c="green.8" aria-live="polite">
        <IconCheck size={16} />
        <Text size="sm">Brouillon enregistré à {dayjs(save.at).format('HH:mm')}</Text>
      </Group>
    );
  return null;
}

const PLAN_LABEL = { NOW: 'Tout publier à l’envoi', SCHEDULE: 'Programmé', DRAFT: 'Garder en brouillon' } as const;

/** Résumé toujours visible à côté des étapes. */
export function SummaryCard({ batch, branchName, needsApproval }: { batch: SeriesBatch; branchName?: string; needsApproval: boolean }) {
  const { series, episodes, plan } = batch;
  const total = episodes.reduce((sum, e) => sum + (e.durationSec ?? 0), 0);
  const done = episodes.filter((e) => e.upload.state === 'done').length;
  const errors = episodes.filter((e) => e.upload.state === 'error').length;
  const bytes = episodes.reduce((sum, e) => sum + e.sizeBytes, 0);
  const sent = episodes.reduce((sum, e) => sum + (e.upload.state === 'done' ? e.sizeBytes : e.upload.state === 'uploading' ? (e.sizeBytes * e.upload.percent) / 100 : 0), 0);
  return (
    <Card radius="xl" p="lg" className={classes.summary} aria-label="Résumé">
      <Title order={4} mb="sm">
        Résumé
      </Title>
      <Stack gap="xs">
        <Row label={series.type === 'PODCAST' ? 'Podcast' : 'Série'} value={series.title.trim() || '—'} />
        {branchName && <Row label="Branche" value={branchName} />}
        <Row label="Épisodes" value={String(episodes.length)} />
        {episodes.length > 0 && <Row label="Avec description" value={`${episodes.filter((e) => e.description.trim()).length} / ${episodes.length}`} />}
        <Row label="Durée totale" value={total ? formatDuration(total) : '—'} />
        <Row label="Langue" value={languageLabel(series.language)} />
        <Row label="Publication" value={plan.mode === 'NOW' && needsApproval ? 'Envoi pour validation' : PLAN_LABEL[plan.mode]} />
        {episodes.length > 0 && (
          <>
            <Divider my={4} />
            <Text size="sm" fw={600}>
              Envois : {done} sur {episodes.length}
            </Text>
            <Progress value={bytes ? (sent * 100) / bytes : 0} size="md" radius="xl" color={errors ? 'orange' : 'blue'} aria-label="Progression totale des envois" />
            {errors > 0 && (
              <Text size="sm" c="orange.8">
                {errors} fichier{errors > 1 ? 's' : ''} à réessayer ou retirer.
              </Text>
            )}
            {done < episodes.length && errors === 0 && (
              <Text size="xs" c="dimmed">
                Gardez cette page ouverte pendant les envois.
              </Text>
            )}
          </>
        )}
        <Divider my={4} />
        <DraftSaveIndicator save={batch.save} onRetry={() => void batch.saveDraft().catch(() => undefined)} />
      </Stack>
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <Group justify="space-between" gap="sm" wrap="nowrap">
      <Text size="sm" c="dimmed">
        {label}
      </Text>
      <Text size="sm" fw={600} ta="right" truncate>
        {value}
      </Text>
    </Group>
  );
}
