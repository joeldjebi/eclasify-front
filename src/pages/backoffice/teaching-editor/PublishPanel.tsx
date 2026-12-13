import { Alert, Box, Button, Group, List, Paper, Stack, Text, TextInput, UnstyledButton } from '@mantine/core';
import { IconAlertTriangle, IconCalendarClock, IconDeviceFloppy, IconInfoCircle, IconSend } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useState } from 'react';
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
  draftLabel = 'Enregistrer comme brouillon',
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
  const [mode, setMode] = useState<'now' | 'later'>('now');
  const tomorrow = dayjs().tz(tz).add(1, 'day');
  const [date, setDate] = useState(tomorrow.format('YYYY-MM-DD'));
  const [time, setTime] = useState('08:00');
  const [error, setError] = useState<string | null>(null);

  const confirm = () => {
    if (mode === 'now') return onPublish();
    const iso = localToIso(date, time, tz);
    if (!iso) return setError('Indiquez une date et une heure.');
    if (new Date(iso).getTime() <= Date.now() + 60_000) return setError('Choisissez une date et une heure à venir.');
    onPublish(iso);
  };

  const blocked = blockers.length > 0;

  return (
    <Stack gap="md">
      {blocked && (
        <Alert color="orange" radius="lg" icon={<IconAlertTriangle size={20} />} title="Pas encore prêt à être publié">
          <List size="sm" spacing={4}>
            {blockers.map((b) => (
              <List.Item key={b}>{b}</List.Item>
            ))}
          </List>
        </Alert>
      )}
      {needsApproval && !blocked && (
        <Alert color="blue" radius="lg" icon={<IconInfoCircle size={20} />}>
          Votre église demande une validation : en cliquant sur « Publier », le message est envoyé à votre responsable. Il
          apparaîtra dans l’application dès qu’il sera validé.
        </Alert>
      )}

      <Stack gap="sm" role="radiogroup" aria-label="Quand publier ?">
        <UnstyledButton className={classes.choice} data-checked={mode === 'now' || undefined} role="radio" aria-checked={mode === 'now'} onClick={() => setMode('now')}>
          <IconSend size={26} color="var(--mantine-color-blue-6)" style={{ flexShrink: 0 }} />
          <Box>
            <Text fw={700}>Publier maintenant</Text>
            <Text size="sm" c="dimmed">
              Le message est visible tout de suite dans l’application.
            </Text>
          </Box>
        </UnstyledButton>
        <UnstyledButton className={classes.choice} data-checked={mode === 'later' || undefined} role="radio" aria-checked={mode === 'later'} onClick={() => setMode('later')}>
          <IconCalendarClock size={26} color="var(--mantine-color-blue-6)" style={{ flexShrink: 0 }} />
          <Box>
            <Text fw={700}>Programmer</Text>
            <Text size="sm" c="dimmed">
              Choisissez le jour et l’heure (heure de {tzCity(tz)}) : le message apparaîtra automatiquement.
            </Text>
          </Box>
        </UnstyledButton>
      </Stack>

      {mode === 'later' && (
        <Paper radius="lg" p="md" bg="var(--app-surface-muted)">
          <Group grow align="flex-start" wrap="wrap">
            <TextInput
              type="date"
              label="Jour"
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
              label={`Heure (${tzCity(tz)})`}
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
                Publication le {dayjs(`${date} ${time}`).format('dddd D MMMM YYYY [à] HH:mm')}.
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
          {mode === 'now' ? (needsApproval ? 'Envoyer pour validation' : 'Publier maintenant') : 'Programmer la publication'}
        </Button>
        {onSaveDraft && (
          <Button size="lg" variant="default" leftSection={<IconDeviceFloppy size={20} />} onClick={onSaveDraft} disabled={loading} style={{ flex: '1 1 220px' }}>
            {draftLabel}
          </Button>
        )}
      </Group>
    </Stack>
  );
}
