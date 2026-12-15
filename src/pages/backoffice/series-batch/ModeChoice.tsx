import { Badge, Box, Group, SimpleGrid, Text, ThemeIcon, UnstyledButton } from '@mantine/core';
import { IconMicrophone, IconPlaylist } from '@tabler/icons-react';
import classes from './batch.module.css';

export type NewMode = 'single' | 'series';

const CARDS: { value: NewMode; title: string; text: string; icon: typeof IconMicrophone }[] = [
  {
    value: 'single',
    title: 'Une prédication',
    text: 'Un seul message audio ou vidéo : un culte, un enseignement, une méditation.',
    icon: IconMicrophone,
  },
  {
    value: 'series',
    title: 'Une série / un podcast',
    text: 'Plusieurs épisodes envoyés en une seule fois, rangés dans l’ordre, publiés ensemble ou au fil des jours.',
    icon: IconPlaylist,
  },
];

/**
 * Grand choix en haut de « Nouvel enseignement ». En version compacte (une fois le choix fait),
 * il reste visible pour changer d'avis.
 */
export function ModeChoice({ value, onChange, compact = false }: { value: NewMode | null; onChange: (m: NewMode) => void; compact?: boolean }) {
  return (
    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md" role="radiogroup" aria-label="Que voulez-vous publier ?" mb={compact ? 'lg' : 'xl'}>
      {CARDS.map((c) => {
        const checked = value === c.value;
        return (
          <UnstyledButton
            key={c.value}
            className={classes.modeCard}
            data-checked={checked || undefined}
            data-compact={compact || undefined}
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(c.value)}
          >
            <Group wrap="nowrap" align="flex-start" gap="md">
              <ThemeIcon size={compact ? 40 : 56} radius="xl" variant={checked ? 'filled' : 'light'}>
                <c.icon size={compact ? 22 : 30} stroke={1.6} />
              </ThemeIcon>
              <Box style={{ minWidth: 0 }}>
                <Group gap="xs">
                  <Text fw={700} size={compact ? 'md' : 'lg'}>
                    {c.title}
                  </Text>
                  {checked && compact && (
                    <Badge size="sm" variant="light">
                      Choisi
                    </Badge>
                  )}
                </Group>
                {!compact && (
                  <Text size="sm" c="dimmed" mt={4}>
                    {c.text}
                  </Text>
                )}
              </Box>
            </Group>
          </UnstyledButton>
        );
      })}
    </SimpleGrid>
  );
}
