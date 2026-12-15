import { Alert, Anchor, Group, List, Paper, SimpleGrid, Stack, Text } from '@mantine/core';
import { IconAlertTriangle, IconCircleCheck } from '@tabler/icons-react';
import { useT } from '@/i18n';
import { formatDuration } from '@/utils/format';
import { PreviewPlayer } from './PreviewPlayer';
import { formatPlanned, overrideToIso, plannedDates } from './schedule';
import { safeTitle, type SeriesBatch } from './useSeriesBatch';

export interface Blocker {
  text: string;
  /** Lien direct : épisode concerné (étape 2) ou étape à revoir */
  episodeKey?: string;
  step?: number;
  /** Champ de l'épisode à mettre au premier plan (titre par défaut) */
  focus?: 'description';
  /** Point lié à la vérification du ministère (sans objet pour un brouillon) */
  kind?: 'verification';
}

/** Étape 4 « Vérifier et envoyer » : récapitulatif lisible, écoute, et ce qui manque encore. */
export function ReviewStep({
  batch,
  tz,
  needsApproval,
  blockers,
  branchName,
  preacherName,
  onGo,
}: {
  batch: SeriesBatch;
  tz: string;
  needsApproval: boolean;
  blockers: Blocker[];
  branchName?: string;
  preacherName: (id: string | null) => string;
  onGo: (b: Blocker) => void;
}) {
  const { series, episodes, plan } = batch;
  const { t } = useT();
  const planned = plannedDates(plan, episodes.length, tz);
  const total = episodes.reduce((sum, e) => sum + (e.durationSec ?? 0), 0);
  const when =
    plan.mode === 'DRAFT'
      ? t('seriesBatch.review.whenDraft')
      : plan.mode === 'SCHEDULE'
        ? planned[0]
          ? t('seriesBatch.review.scheduledFrom', { rhythm: t(`seriesBatch.review.rhythm.${plan.rhythm ?? 'WEEKLY'}`), date: formatPlanned(planned[0], tz) })
          : t('seriesBatch.review.scheduled', { rhythm: t(`seriesBatch.review.rhythm.${plan.rhythm ?? 'WEEKLY'}`) })
        : needsApproval
          ? t('seriesBatch.review.whenApproval')
          : t('seriesBatch.review.whenNow');

  return (
    <Stack gap="lg">
      {blockers.length > 0 ? (
        <Alert color="orange" radius="lg" icon={<IconAlertTriangle size={20} />} title={t('seriesBatch.review.blockersTitle')}>
          <List size="sm" spacing={6}>
            {blockers.map((b) => (
              <List.Item key={b.text}>
                {b.text}{' '}
                {(b.episodeKey || b.step !== undefined) && (
                  <Anchor component="button" type="button" size="sm" fw={600} onClick={() => onGo(b)}>
                    {b.episodeKey ? t('seriesBatch.review.goEpisode') : t('seriesBatch.review.fix')}
                  </Anchor>
                )}
              </List.Item>
            ))}
          </List>
        </Alert>
      ) : (
        <Alert color="green" radius="lg" icon={<IconCircleCheck size={20} />}>
          {t('seriesBatch.review.allReady')}
        </Alert>
      )}

      <SimpleGrid cols={{ base: 1, xs: 3 }} spacing="sm">
        <Stat label={series.type === 'PODCAST' ? t('labels.seriesType.PODCAST') : t('seriesBatch.series')} value={series.title || '—'} />
        <Stat label={t('seriesBatch.review.episodes')} value={String(episodes.length)} />
        <Stat label={t('seriesBatch.review.totalDuration')} value={total ? formatDuration(total) : '—'} />
      </SimpleGrid>
      <Text size="sm">
        {branchName ? `${t('seriesBatch.review.branch', { name: branchName })} ` : ''}
        {when}
      </Text>

      <Stack gap="sm">
        {episodes.map((e, i) => {
          const iso = overrideToIso(e.dateOverride, tz) ?? planned[i];
          return (
            <Paper key={e.key} withBorder radius="lg" p="md">
              <Group justify="space-between" wrap="wrap" gap="xs" mb={6}>
                <Text fw={700}>
                  {i + 1}. {safeTitle(e, i)}
                </Text>
                <Text size="sm" c="dimmed">
                  {e.durationSec ? formatDuration(e.durationSec) : ''}
                </Text>
              </Group>
              {e.description.trim() ? (
                <Text size="sm" mb={6} style={{ whiteSpace: 'pre-line' }}>
                  {e.description.trim()}
                </Text>
              ) : (
                <Text size="sm" c="dimmed" fs="italic" mb={6}>
                  {t('seriesBatch.review.noDescription')}{' '}
                  <Anchor component="button" type="button" size="sm" onClick={() => onGo({ text: '', episodeKey: e.key, focus: 'description' })}>
                    {t('seriesBatch.review.addOne')}
                  </Anchor>
                </Text>
              )}
              <Text size="sm" c="dimmed" mb="xs">
                {preacherName(e.preacherId)} · {plan.mode === 'DRAFT' ? t('seriesBatch.publish.whenDraft') : iso ? formatPlanned(iso, tz) : needsApproval ? t('seriesBatch.publish.whenApproval') : t('seriesBatch.publish.whenSent')}
              </Text>
              {e.previewUrl && <PreviewPlayer id={`review-${e.key}`} src={e.previewUrl} kind={e.kind} label={safeTitle(e, i)} />}
            </Paper>
          );
        })}
      </Stack>
    </Stack>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Paper radius="lg" p="md" bg="var(--app-surface-muted)">
      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
        {label}
      </Text>
      <Text fw={700} size="lg" truncate>
        {value}
      </Text>
    </Paper>
  );
}
