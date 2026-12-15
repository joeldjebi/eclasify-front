import { Alert, Box, Group, Paper, Stack, Text, TextInput, UnstyledButton } from '@mantine/core';
import { IconCalendarClock, IconDeviceFloppy, IconInfoCircle, IconSend, type Icon } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useRef, type KeyboardEvent } from 'react';
import { useT } from '@/i18n';
import editorClasses from '../teaching-editor/editor.module.css';
import { tzCity } from '../teaching-editor/schedule';
import type { PublishPlan } from './kinds';

/**
 * Étape « Publication » : maintenant, à une date choisie (heure du ministère) ou garder en
 * brouillon. Si l'église mère valide les contenus, « maintenant » devient « Envoyer pour validation ».
 */
export function PublishChoice({
  value,
  onChange,
  tz,
  needsApproval,
  verified,
  error,
}: {
  value: PublishPlan;
  onChange: (p: PublishPlan) => void;
  tz: string;
  needsApproval: boolean;
  /** Ministère vérifié par Eclesify (sinon seul le brouillon est possible) */
  verified: boolean;
  error?: string | null;
}) {
  const { t, lang } = useT();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const city = tzCity(tz);
  const choices: { mode: PublishPlan['mode']; title: string; text: string; icon: Icon }[] = [
    {
      mode: 'NOW',
      title: needsApproval ? t('teachingForm.publish.nowApproval') : t('teachingForm.publish.now'),
      text: needsApproval ? t('teachingForm.publish.nowApprovalText') : t('teachingForm.publish.nowText'),
      icon: IconSend,
    },
    {
      mode: 'SCHEDULE',
      title: t('teachingForm.publish.schedule'),
      text: needsApproval ? t('teachingForm.publish.scheduleApprovalText', { city }) : t('teachingForm.publish.scheduleText', { city }),
      icon: IconCalendarClock,
    },
    {
      mode: 'DRAFT',
      title: t('teachingForm.publish.draft'),
      text: t('teachingForm.publish.draftText'),
      icon: IconDeviceFloppy,
    },
  ];
  const set = (patch: Partial<PublishPlan>) => onChange({ ...value, ...patch });
  const onKey = (e: KeyboardEvent, i: number) => {
    const delta = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = (i + delta + choices.length) % choices.length;
    refs.current[next]?.focus();
    set({ mode: choices[next].mode });
  };

  return (
    <Stack gap="md">
      {!verified && (
        <Alert color="blue" radius="lg" icon={<IconInfoCircle size={20} />}>
          {t('teachingForm.publish.notVerified')}
        </Alert>
      )}
      <Stack gap="sm" role="radiogroup" aria-label={t('teachingForm.publish.when')}>
        {choices.map((c, i) => {
          const checked = value.mode === c.mode;
          return (
            <UnstyledButton
              key={c.mode}
              ref={(el) => {
                refs.current[i] = el;
              }}
              id={i === 0 ? 'teaching-publish' : undefined}
              className={editorClasses.choice}
              data-checked={checked || undefined}
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              onClick={() => set({ mode: c.mode })}
              onKeyDown={(e) => onKey(e, i)}
            >
              <c.icon size={26} color="var(--mantine-color-blue-6)" style={{ flexShrink: 0 }} />
              <Box>
                <Text fw={700}>{c.title}</Text>
                <Text size="sm" c="dimmed">
                  {c.text}
                </Text>
              </Box>
            </UnstyledButton>
          );
        })}
      </Stack>

      {value.mode === 'SCHEDULE' && (
        <Paper radius="lg" p="md" bg="var(--app-surface-muted)">
          <Group grow align="flex-start" wrap="wrap">
            <TextInput
              id="teaching-schedule-date"
              type="date"
              label={t('teachingForm.publish.day')}
              size="md"
              value={value.date}
              min={dayjs().tz(tz).format('YYYY-MM-DD')}
              onChange={(e) => set({ date: e.currentTarget.value })}
            />
            <TextInput type="time" label={t('teachingForm.publish.time', { city })} size="md" value={value.time} onChange={(e) => set({ time: e.currentTarget.value })} />
          </Group>
          {error ? (
            <Text c="orange.8" size="sm" mt="xs" role="alert">
              {error}
            </Text>
          ) : (
            value.date &&
            value.time && (
              <Text size="sm" mt="xs">
                {t('teachingForm.publish.on', {
                  date: dayjs(`${value.date} ${value.time}`).format(lang === 'en' ? 'dddd, MMMM D, YYYY [at] h:mm A' : 'dddd D MMMM YYYY [à] HH:mm'),
                })}
              </Text>
            )
          )}
        </Paper>
      )}
    </Stack>
  );
}
