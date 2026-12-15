import { Alert, Box, Group, List, Paper, SegmentedControl, Stack, Text, TextInput, UnstyledButton } from '@mantine/core';
import { IconCalendarClock, IconDeviceFloppy, IconInfoCircle, IconSend } from '@tabler/icons-react';
import dayjs from 'dayjs';
import type { SeriesDraftPlan } from '@/api/types';
import editorClasses from '../teaching-editor/editor.module.css';
import { tzCity } from '../teaching-editor/schedule';
import { formatPlanned, overrideToIso, plannedDates } from './schedule';
import { safeTitle, type SeriesBatch } from './useSeriesBatch';

/** Étape 3 « Publication » : tout maintenant, au fil des jours, ou garder en brouillon. */
export function PublishStep({ batch, tz, needsApproval, planError }: { batch: SeriesBatch; tz: string; needsApproval: boolean; planError?: string | null }) {
  const { plan, setPlan, episodes } = batch;
  const set = (patch: Partial<SeriesDraftPlan>) => setPlan((p) => ({ ...p, ...patch }));
  const choose = (mode: SeriesDraftPlan['mode']) =>
    set(mode === 'SCHEDULE' && !plan.startDate ? { mode, startDate: dayjs().tz(tz).add(1, 'day').format('YYYY-MM-DD'), time: plan.time ?? '08:00', rhythm: plan.rhythm ?? 'WEEKLY' } : { mode });
  const planned = plannedDates(plan, episodes.length, tz);
  const n = episodes.length;
  const all = n > 1 ? `les ${n} épisodes` : 'l’épisode';

  const options: { mode: SeriesDraftPlan['mode']; icon: typeof IconSend; title: string; text: string }[] = [
    {
      mode: 'NOW',
      icon: IconSend,
      title: needsApproval ? 'Tout envoyer pour validation' : 'Tout publier maintenant',
      text: needsApproval
        ? `Votre responsable reçoit ${all} ; ils apparaîtront dans l’application dès qu’il les aura validés.`
        : `Les fidèles retrouvent ${all} dans l’application dès qu’ils sont prêts.`,
    },
    {
      mode: 'SCHEDULE',
      icon: IconCalendarClock,
      title: 'Programmer',
      text: 'Un épisode par jour ou par semaine, ou tous le même jour : ils apparaîtront automatiquement.',
    },
    {
      mode: 'DRAFT',
      icon: IconDeviceFloppy,
      title: 'Garder en brouillon',
      text: 'Rien n’est publié. Vous pourrez reprendre cet envoi plus tard depuis « Nouvel enseignement ».',
    },
  ];

  return (
    <Stack gap="lg">
      {needsApproval && plan.mode !== 'DRAFT' && (
        <Alert color="blue" radius="lg" icon={<IconInfoCircle size={20} />}>
          Votre église demande une validation : les épisodes seront envoyés à votre responsable. Les dates choisies seront respectées une fois validés.
        </Alert>
      )}
      <Stack gap="sm" role="radiogroup" aria-label="Quand publier ?">
        {options.map((o) => (
          <UnstyledButton key={o.mode} className={editorClasses.choice} data-checked={plan.mode === o.mode || undefined} role="radio" aria-checked={plan.mode === o.mode} onClick={() => choose(o.mode)}>
            <o.icon size={26} color="var(--mantine-color-blue-6)" style={{ flexShrink: 0 }} />
            <Box>
              <Text fw={700}>{o.title}</Text>
              <Text size="sm" c="dimmed">
                {o.text}
              </Text>
            </Box>
          </UnstyledButton>
        ))}
      </Stack>

      {plan.mode === 'SCHEDULE' && (
        <Paper radius="lg" p="md" bg="var(--app-surface-muted)">
          <Stack gap="md">
            <SegmentedControl
              fullWidth
              size="md"
              value={plan.rhythm ?? 'WEEKLY'}
              onChange={(v) => set({ rhythm: v as SeriesDraftPlan['rhythm'] })}
              data={[
                { value: 'DAILY', label: 'Un par jour' },
                { value: 'WEEKLY', label: 'Un par semaine' },
                { value: 'SAME_DAY', label: 'Tous le même jour' },
              ]}
              aria-label="Rythme de publication"
            />
            <Group grow align="flex-start" wrap="wrap">
              <TextInput
                type="date"
                label={plan.rhythm === 'SAME_DAY' ? 'Jour' : 'Premier épisode le'}
                size="md"
                value={plan.startDate ?? ''}
                min={dayjs().tz(tz).format('YYYY-MM-DD')}
                onChange={(e) => set({ startDate: e.currentTarget.value })}
              />
              <TextInput type="time" label={`Heure (${tzCity(tz)})`} size="md" value={plan.time ?? ''} onChange={(e) => set({ time: e.currentTarget.value })} />
            </Group>
            {planError && (
              <Text size="sm" c="orange.8" role="alert">
                {planError}
              </Text>
            )}
          </Stack>
        </Paper>
      )}

      {n > 0 && plan.mode !== 'DRAFT' && (
        <div>
          <Text fw={700} mb={6}>
            Calendrier
          </Text>
          <List spacing={6} size="sm" listStyleType="none" ml={0} pl={0}>
            {episodes.map((e, i) => {
              const iso = overrideToIso(e.dateOverride, tz) ?? planned[i];
              return (
                <List.Item key={e.key}>
                  <Text size="sm" span fw={600}>
                    {i + 1}. {safeTitle(e, i)}
                  </Text>
                  <Text size="sm" span c="dimmed">
                    {' '}
                    — {iso ? formatPlanned(iso, tz) : needsApproval ? 'dès la validation' : 'dès l’envoi'}
                    {e.dateOverride ? ' (date particulière)' : ''}
                  </Text>
                </List.Item>
              );
            })}
          </List>
        </div>
      )}
    </Stack>
  );
}
