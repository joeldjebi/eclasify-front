import { Alert, Box, Group, List, Paper, SegmentedControl, Stack, Text, TextInput, UnstyledButton } from '@mantine/core';
import { IconCalendarClock, IconDeviceFloppy, IconInfoCircle, IconSend } from '@tabler/icons-react';
import dayjs from 'dayjs';
import type { SeriesDraftPlan } from '@/api/types';
import { useT } from '@/i18n';
import editorClasses from '../teaching-editor/editor.module.css';
import { tzCity } from '../teaching-editor/schedule';
import { formatPlanned, overrideToIso, plannedDates } from './schedule';
import { safeTitle, type SeriesBatch } from './useSeriesBatch';

/** Étape 3 « Publication » : tout maintenant, au fil des jours, ou garder en brouillon. */
export function PublishStep({ batch, tz, needsApproval, planError }: { batch: SeriesBatch; tz: string; needsApproval: boolean; planError?: string | null }) {
  const { plan, setPlan, episodes } = batch;
  const { t } = useT();
  const set = (patch: Partial<SeriesDraftPlan>) => setPlan((p) => ({ ...p, ...patch }));
  const choose = (mode: SeriesDraftPlan['mode']) =>
    set(mode === 'SCHEDULE' && !plan.startDate ? { mode, startDate: dayjs().tz(tz).add(1, 'day').format('YYYY-MM-DD'), time: plan.time ?? '08:00', rhythm: plan.rhythm ?? 'WEEKLY' } : { mode });
  const planned = plannedDates(plan, episodes.length, tz);
  const n = episodes.length;
  const all = t('seriesBatch.publish.all', { count: n });

  const options: { mode: SeriesDraftPlan['mode']; icon: typeof IconSend; title: string; text: string }[] = [
    {
      mode: 'NOW',
      icon: IconSend,
      title: needsApproval ? t('seriesBatch.publish.nowApprovalTitle') : t('seriesBatch.publish.nowTitle'),
      text: needsApproval
        ? t('seriesBatch.publish.nowApprovalText', { all })
        : t('seriesBatch.publish.nowText', { all }),
    },
    {
      mode: 'SCHEDULE',
      icon: IconCalendarClock,
      title: t('seriesBatch.publish.scheduleTitle'),
      text: t('seriesBatch.publish.scheduleText'),
    },
    {
      mode: 'DRAFT',
      icon: IconDeviceFloppy,
      title: t('seriesBatch.publish.draftTitle'),
      text: t('seriesBatch.publish.draftText'),
    },
  ];

  return (
    <Stack gap="lg">
      {needsApproval && plan.mode !== 'DRAFT' && (
        <Alert color="blue" radius="lg" icon={<IconInfoCircle size={20} />}>
          {t('seriesBatch.publish.approvalInfo')}
        </Alert>
      )}
      <Stack gap="sm" role="radiogroup" aria-label={t('seriesBatch.steps.publish.description')}>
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
                { value: 'DAILY', label: t('seriesBatch.publish.rhythm.DAILY') },
                { value: 'WEEKLY', label: t('seriesBatch.publish.rhythm.WEEKLY') },
                { value: 'SAME_DAY', label: t('seriesBatch.publish.rhythm.SAME_DAY') },
              ]}
              aria-label={t('seriesBatch.publish.rhythmAria')}
            />
            <Group grow align="flex-start" wrap="wrap">
              <TextInput
                type="date"
                label={plan.rhythm === 'SAME_DAY' ? t('seriesBatch.publish.day') : t('seriesBatch.publish.firstOn')}
                size="md"
                value={plan.startDate ?? ''}
                min={dayjs().tz(tz).format('YYYY-MM-DD')}
                onChange={(e) => set({ startDate: e.currentTarget.value })}
              />
              <TextInput type="time" label={t('seriesBatch.publish.time', { city: tzCity(tz) })} size="md" value={plan.time ?? ''} onChange={(e) => set({ time: e.currentTarget.value })} />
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
            {t('seriesBatch.publish.calendar')}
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
                    — {iso ? formatPlanned(iso, tz) : needsApproval ? t('seriesBatch.publish.whenApproval') : t('seriesBatch.publish.whenSent')}
                    {e.dateOverride ? ` ${t('seriesBatch.publish.specificDate')}` : ''}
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
