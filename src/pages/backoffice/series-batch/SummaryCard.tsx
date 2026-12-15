import { Anchor, Card, Divider, Group, Progress, Stack, Text, Title } from '@mantine/core';
import { IconAlertCircle, IconCheck, IconCloudUpload } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useT } from '@/i18n';
import { formatDuration, timeFormat } from '@/utils/format';
import { languageLabel } from '@/utils/languages';
import classes from './batch.module.css';
import type { SaveStatus, SeriesBatch } from './useSeriesBatch';

/** « Brouillon enregistré à 14:32 », « Enregistrement… », ou un message rassurant avec réessai. */
export function DraftSaveIndicator({ save, onRetry }: { save: SaveStatus; onRetry: () => void }) {
  const { t } = useT();
  if (save.state === 'saving')
    return (
      <Group gap={6} c="dimmed" aria-live="polite">
        <IconCloudUpload size={16} />
        <Text size="sm">{t('seriesBatch.summary.saving')}</Text>
      </Group>
    );
  if (save.state === 'error')
    return (
      <Group gap={6} c="orange.8" aria-live="polite" wrap="nowrap">
        <IconAlertCircle size={16} style={{ flexShrink: 0 }} />
        <Text size="sm">
          {t('seriesBatch.summary.saveError')}{' '}
          <Anchor component="button" type="button" size="sm" fw={600} onClick={onRetry}>
            {t('common.retry')}
          </Anchor>
        </Text>
      </Group>
    );
  if (save.at)
    return (
      <Group gap={6} c="green.8" aria-live="polite">
        <IconCheck size={16} />
        <Text size="sm">{t('seriesBatch.summary.savedAt', { time: dayjs(save.at).format(timeFormat()) })}</Text>
      </Group>
    );
  return null;
}

const PLAN_LABEL_KEY = { NOW: 'seriesBatch.summary.plan.NOW', SCHEDULE: 'labels.teachingStatus.SCHEDULED', DRAFT: 'seriesBatch.publish.draftTitle' } as const;

/** Résumé toujours visible à côté des étapes. */
export function SummaryCard({ batch, branchName, needsApproval }: { batch: SeriesBatch; branchName?: string; needsApproval: boolean }) {
  const { series, episodes, plan } = batch;
  const { t } = useT();
  const total = episodes.reduce((sum, e) => sum + (e.durationSec ?? 0), 0);
  const done = episodes.filter((e) => e.upload.state === 'done').length;
  const errors = episodes.filter((e) => e.upload.state === 'error').length;
  const bytes = episodes.reduce((sum, e) => sum + e.sizeBytes, 0);
  const sent = episodes.reduce((sum, e) => sum + (e.upload.state === 'done' ? e.sizeBytes : e.upload.state === 'uploading' ? (e.sizeBytes * e.upload.percent) / 100 : 0), 0);
  return (
    <Card radius="xl" p="lg" className={classes.summary} aria-label={t('seriesBatch.summary.title')}>
      <Title order={4} mb="sm">
        {t('seriesBatch.summary.title')}
      </Title>
      <Stack gap="xs">
        <Row label={series.type === 'PODCAST' ? t('labels.seriesType.PODCAST') : t('seriesBatch.series')} value={series.title.trim() || '—'} />
        {branchName && <Row label={t('seriesBatch.summary.branch')} value={branchName} />}
        <Row label={t('seriesBatch.review.episodes')} value={String(episodes.length)} />
        {episodes.length > 0 && <Row label={t('seriesBatch.summary.withDescription')} value={`${episodes.filter((e) => e.description.trim()).length} / ${episodes.length}`} />}
        <Row label={t('seriesBatch.review.totalDuration')} value={total ? formatDuration(total) : '—'} />
        <Row label={t('seriesBatch.summary.language')} value={languageLabel(series.language)} />
        <Row label={t('seriesBatch.summary.publishing')} value={plan.mode === 'NOW' && needsApproval ? t('seriesBatch.summary.sendForApproval') : t(PLAN_LABEL_KEY[plan.mode])} />
        {episodes.length > 0 && (
          <>
            <Divider my={4} />
            <Text size="sm" fw={600}>
              {t('seriesBatch.summary.uploads', { done, total: episodes.length })}
            </Text>
            <Progress value={bytes ? (sent * 100) / bytes : 0} size="md" radius="xl" color={errors ? 'orange' : 'blue'} aria-label={t('seriesBatch.summary.progressAria')} />
            {errors > 0 && (
              <Text size="sm" c="orange.8">
                {t('seriesBatch.summary.toRetry', { count: errors })}
              </Text>
            )}
            {done < episodes.length && errors === 0 && (
              <Text size="xs" c="dimmed">
                {t('seriesBatch.summary.keepOpen')}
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
