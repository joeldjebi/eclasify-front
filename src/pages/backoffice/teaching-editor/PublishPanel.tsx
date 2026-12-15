import { Alert, Box, Button, Group, List, Paper, Stack, Text, TextInput, UnstyledButton } from '@mantine/core';
import { IconAlertTriangle, IconCalendarClock, IconDeviceFloppy, IconInfoCircle, IconSend } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useState } from 'react';
import { useT } from '@/i18n';
import { timeFormat } from '@/utils/format';
import classes from './editor.module.css';
import { localToIso, tzCity } from './schedule';

/**
 * Choix de publication en gros boutons : publier maintenant, programmer (date et heure locales
 * du ministère) ou garder en brouillon. Explique les obstacles et la validation éventuelle.
 */
export function PublishPanel({
  blockers,
  needsApproval,
  tz,
  loading,
  onPublish,
  onSaveDraft,
  draftLabel,
}: {
  /** Ce qui empêche de publier (fichier manquant, en préparation…) */
  blockers: string[];
  needsApproval: boolean;
  tz: string;
  loading: boolean;
  onPublish: (scheduledAt?: string) => void;
  onSaveDraft?: () => void;
  draftLabel?: string;
}) {
  const { t, lang } = useT();
  const [mode, setMode] = useState<'now' | 'later'>('now');
  const tomorrow = dayjs().tz(tz).add(1, 'day');
  const [date, setDate] = useState(tomorrow.format('YYYY-MM-DD'));
  const [time, setTime] = useState('08:00');
  const [error, setError] = useState<string | null>(null);

  const confirm = () => {
    if (mode === 'now') return onPublish();
    const iso = localToIso(date, time, tz);
    if (!iso) return setError(t('teachingEdit.publish.missingDate'));
    if (new Date(iso).getTime() <= Date.now() + 60_000) return setError(t('teachingEdit.publish.pastDate'));
    onPublish(iso);
  };

  const blocked = blockers.length > 0;

  return (
    <Stack gap="md">
      {blocked && (
        <Alert color="orange" radius="lg" icon={<IconAlertTriangle size={20} />} title={t('teachingEdit.publish.notReady')}>
          <List size="sm" spacing={4}>
            {blockers.map((b) => (
              <List.Item key={b}>{b}</List.Item>
            ))}
          </List>
        </Alert>
      )}
      {needsApproval && !blocked && (
        <Alert color="blue" radius="lg" icon={<IconInfoCircle size={20} />}>
          {t('teachingEdit.publish.approvalInfo')}
        </Alert>
      )}

      <Stack gap="sm" role="radiogroup" aria-label={t('teachingEdit.publish.when')}>
        <UnstyledButton className={classes.choice} data-checked={mode === 'now' || undefined} role="radio" aria-checked={mode === 'now'} onClick={() => setMode('now')}>
          <IconSend size={26} color="var(--mantine-color-blue-6)" style={{ flexShrink: 0 }} />
          <Box>
            <Text fw={700}>{t('teachings.publishNow')}</Text>
            <Text size="sm" c="dimmed">
              {t('teachingEdit.publish.nowText')}
            </Text>
          </Box>
        </UnstyledButton>
        <UnstyledButton className={classes.choice} data-checked={mode === 'later' || undefined} role="radio" aria-checked={mode === 'later'} onClick={() => setMode('later')}>
          <IconCalendarClock size={26} color="var(--mantine-color-blue-6)" style={{ flexShrink: 0 }} />
          <Box>
            <Text fw={700}>{t('teachingEdit.publish.schedule')}</Text>
            <Text size="sm" c="dimmed">
              {t('teachingEdit.publish.scheduleText', { city: tzCity(tz) })}
            </Text>
          </Box>
        </UnstyledButton>
      </Stack>

      {mode === 'later' && (
        <Paper radius="lg" p="md" bg="var(--app-surface-muted)">
          <Group grow align="flex-start" wrap="wrap">
            <TextInput
              type="date"
              label={t('teachingEdit.publish.day')}
              size="lg"
              value={date}
              min={dayjs().tz(tz).format('YYYY-MM-DD')}
              onChange={(e) => {
                setDate(e.currentTarget.value);
                setError(null);
              }}
            />
            <TextInput
              type="time"
              label={t('teachingEdit.publish.time', { city: tzCity(tz) })}
              size="lg"
              value={time}
              onChange={(e) => {
                setTime(e.currentTarget.value);
                setError(null);
              }}
            />
          </Group>
          {error ? (
            <Text c="red.7" size="sm" mt="xs" role="alert">
              {error}
            </Text>
          ) : (
            date &&
            time && (
              <Text size="sm" mt="xs">
                {t('teachingEdit.publish.summary', {
                  date: dayjs(`${date} ${time}`).format(lang === 'en' ? `dddd, MMMM D, YYYY [at] ${timeFormat()}` : `dddd D MMMM YYYY [à] ${timeFormat()}`),
                })}
              </Text>
            )
          )}
        </Paper>
      )}

      <Group gap="sm" wrap="wrap">
        <Button
          size="lg"
          leftSection={mode === 'now' ? <IconSend size={20} /> : <IconCalendarClock size={20} />}
          loading={loading}
          disabled={blocked}
          onClick={confirm}
          style={{ flex: '1 1 220px' }}
        >
          {mode === 'now' ? (needsApproval ? t('teachingEdit.publish.sendForApproval') : t('teachings.publishNow')) : t('teachingEdit.publish.schedulePublication')}
        </Button>
        {onSaveDraft && (
          <Button size="lg" variant="default" leftSection={<IconDeviceFloppy size={20} />} onClick={onSaveDraft} disabled={loading} style={{ flex: '1 1 220px' }}>
            {draftLabel ?? t('teachingEdit.publish.saveAsDraft')}
          </Button>
        )}
      </Group>
    </Stack>
  );
}
