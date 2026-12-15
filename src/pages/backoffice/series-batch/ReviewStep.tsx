import { Alert, Anchor, Group, List, Paper, SimpleGrid, Stack, Text } from '@mantine/core';
import { IconAlertTriangle, IconCircleCheck } from '@tabler/icons-react';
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
  const planned = plannedDates(plan, episodes.length, tz);
  const total = episodes.reduce((sum, e) => sum + (e.durationSec ?? 0), 0);
  const when =
    plan.mode === 'DRAFT'
      ? 'Rien n’est publié pour l’instant : l’envoi reste en brouillon.'
      : plan.mode === 'SCHEDULE'
        ? `Programmé : ${plan.rhythm === 'DAILY' ? 'un épisode par jour' : plan.rhythm === 'SAME_DAY' ? 'tous le même jour' : 'un épisode par semaine'}${planned[0] ? `, à partir du ${formatPlanned(planned[0], tz)}` : ''}.`
        : needsApproval
          ? 'Envoyés à votre responsable pour validation, puis publiés.'
          : 'Publiés dès l’envoi.';

  return (
    <Stack gap="lg">
      {blockers.length > 0 ? (
        <Alert color="orange" radius="lg" icon={<IconAlertTriangle size={20} />} title="Encore quelques points avant d’envoyer">
          <List size="sm" spacing={6}>
            {blockers.map((b) => (
              <List.Item key={b.text}>
                {b.text}{' '}
                {(b.episodeKey || b.step !== undefined) && (
                  <Anchor component="button" type="button" size="sm" fw={600} onClick={() => onGo(b)}>
                    {b.episodeKey ? 'Aller à l’épisode' : 'Corriger'}
                  </Anchor>
                )}
              </List.Item>
            ))}
          </List>
        </Alert>
      ) : (
        <Alert color="green" radius="lg" icon={<IconCircleCheck size={20} />}>
          Tout est prêt. Relisez le récapitulatif puis cliquez sur le bouton en bas de la page.
        </Alert>
      )}

      <SimpleGrid cols={{ base: 1, xs: 3 }} spacing="sm">
        <Stat label={series.type === 'PODCAST' ? 'Podcast' : 'Série'} value={series.title || '—'} />
        <Stat label="Épisodes" value={String(episodes.length)} />
        <Stat label="Durée totale" value={total ? formatDuration(total) : '—'} />
      </SimpleGrid>
      <Text size="sm">
        {branchName ? `Branche : ${branchName}. ` : ''}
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
                  Pas de description (facultative).{' '}
                  <Anchor component="button" type="button" size="sm" onClick={() => onGo({ text: '', episodeKey: e.key, focus: 'description' })}>
                    En ajouter une
                  </Anchor>
                </Text>
              )}
              <Text size="sm" c="dimmed" mb="xs">
                {preacherName(e.preacherId)} · {plan.mode === 'DRAFT' ? 'brouillon' : iso ? formatPlanned(iso, tz) : needsApproval ? 'dès la validation' : 'dès l’envoi'}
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
