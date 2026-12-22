import { Anchor, Box, Group, SimpleGrid, Text, ThemeIcon, UnstyledButton } from '@mantine/core';
import { IconArrowRight, IconBroadcast, IconListNumbers, IconMasksTheater, IconMicrophone, IconMovie, IconWorld, type Icon } from '@tabler/icons-react';
import { useRef, type KeyboardEvent } from 'react';
import { useT } from '@/i18n';
import classes from './form.module.css';
import type { TeachingKind } from './kinds';

/** Cartes de choix (titre, texte et exemple : teachingForm.type.<valeur>.*). */
const CARDS: { value: TeachingKind; icon: Icon }[] = [
  { value: 'single', icon: IconMicrophone },
  { value: 'series', icon: IconListNumbers },
  { value: 'podcast', icon: IconBroadcast },
];

/** Vidéos des ministères : film, documentaire, épisode de drama. */
const FILM_CARDS: { value: TeachingKind; icon: Icon }[] = [
  { value: 'film', icon: IconMovie },
  { value: 'documentary', icon: IconWorld },
  { value: 'drama', icon: IconMasksTheater },
];

/**
 * Première question du formulaire : message seul, épisode d'une série ou d'un podcast ; pour les
 * ministères, film, documentaire ou épisode de drama.
 * Grandes cartes au clavier (flèches gauche/droite ou haut/bas, comme des boutons radio).
 */
export function TypeChoice({
  value,
  onChange,
  compact = false,
  onBatch,
  error,
  films = false,
}: {
  value: TeachingKind | null;
  onChange: (k: TeachingKind) => void;
  /** Version réduite (fiche d'un enseignement existant) */
  compact?: boolean;
  /** Lien « Envoyer plusieurs épisodes d'un coup » */
  onBatch?: () => void;
  error?: string;
  /** Propose aussi film, documentaire et drama (ministères) */
  films?: boolean;
}) {
  const { t } = useT();
  const cards = films ? [...CARDS, ...FILM_CARDS] : CARDS;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = (i + delta + cards.length) % cards.length;
    refs.current[next]?.focus();
    onChange(cards[next].value);
  };
  const focusIndex = Math.max(0, cards.findIndex((c) => c.value === value));

  return (
    <Box>
      <Box role="radiogroup" aria-label={t('teachingForm.type.question')} aria-describedby={error ? 'teaching-kind-error' : undefined}>
        {[CARDS, ...(films ? [FILM_CARDS] : [])].map((group, g) => (
          <Box key={g} mt={g ? (compact ? 'sm' : 'lg') : 0}>
            {g > 0 && (
              <Text fw={700} size="sm" mb="xs" c="dimmed">
                {t('teachingForm.type.videoGroup')}
              </Text>
            )}
            <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
              {group.map((c, j) => {
                const i = g * CARDS.length + j;
                const checked = value === c.value;
                return (
                  <UnstyledButton
                    key={c.value}
                    ref={(el) => {
                      refs.current[i] = el;
                    }}
                    id={i === 0 ? 'teaching-kind' : undefined}
                    className={classes.kindCard}
                    data-checked={checked || undefined}
                    data-compact={compact || undefined}
                    role="radio"
                    aria-checked={checked}
                    tabIndex={i === focusIndex ? 0 : -1}
                    onClick={() => onChange(c.value)}
                    onKeyDown={(e) => onKey(e, i)}
                  >
                    <div className={classes.kindInner} data-compact={compact || undefined}>
                      <ThemeIcon size={compact ? 40 : 52} radius="xl" variant={checked ? 'filled' : 'light'} style={{ flexShrink: 0 }}>
                        <c.icon size={compact ? 22 : 28} stroke={1.6} />
                      </ThemeIcon>
                      <Box style={{ minWidth: 0 }}>
                        <Group gap="xs" wrap="nowrap">
                          <Text fw={700} size={compact ? 'md' : 'lg'} lh={1.3}>
                            {t(`teachingForm.type.${c.value}.title`)}
                          </Text>
                        </Group>
                        {!compact && (
                          <>
                            <Text size="sm" c="dimmed" mt={6}>
                              {t(`teachingForm.type.${c.value}.text`)}
                            </Text>
                            <Text size="sm" mt={6} fs="italic" c="var(--app-accent-text)">
                              {t(`teachingForm.type.${c.value}.example`)}
                            </Text>
                          </>
                        )}
                      </Box>
                    </div>
                  </UnstyledButton>
                );
              })}
            </SimpleGrid>
          </Box>
        ))}
      </Box>
      {error && (
        <Text id="teaching-kind-error" size="sm" c="orange.8" mt="sm" role="alert">
          {error}
        </Text>
      )}
      {onBatch && (
        <Text size="sm" c="dimmed" mt="md">
          {t('teachingForm.type.batchPrompt')}{' '}
          <Anchor component="button" type="button" size="sm" fw={600} onClick={onBatch} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            {t('teachingForm.type.batchLink')} <IconArrowRight size={14} />
          </Anchor>
        </Text>
      )}
    </Box>
  );
}
