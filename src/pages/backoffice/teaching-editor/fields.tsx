import {
  Autocomplete,
  Button,
  Group,
  Pill,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  UnstyledButton,
} from '@mantine/core';
import {
  IconBible,
  IconBulb,
  IconCheck,
  IconCoin,
  IconCross,
  IconFirstAidKit,
  IconFlame,
  IconHomeHeart,
  IconMoodKid,
  IconMusic,
  IconPlus,
  IconPray,
  IconSpeakerphone,
  IconSunrise,
  IconTag,
  type Icon,
} from '@tabler/icons-react';
import { useState } from 'react';
import type { PublicTheme } from '@/api/types';
import { BIBLE_BOOKS } from '@/utils/bible';
import classes from './editor.module.css';

// ── Versets ───────────────────────────────────

/**
 * Versets de référence : choix du livre avec aide à la saisie, puis chapitre et versets
 * (ex : 3:16). Chaque référence apparaît en pastille, supprimable.
 */
export function BibleReferencesField({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [book, setBook] = useState('');
  const [verse, setVerse] = useState('');
  const [error, setError] = useState<string | null>(null);

  const add = () => {
    const b = book.trim();
    const v = verse.trim();
    if (!b) {
      setError('Choisissez d’abord le livre (ex : Jean).');
      return;
    }
    if (v && !/^\d+([:.,]\d+)?([-–]\d+)?([:.,]\d+)?$/.test(v)) {
      setError('Écrivez le chapitre puis les versets, par exemple 3:16 ou 3:16-18.');
      return;
    }
    const ref = v ? `${b} ${v.replace(/[.,]/g, ':')}` : b;
    if (value.includes(ref)) {
      setError('Cette référence est déjà ajoutée.');
      return;
    }
    if (value.length >= 20) {
      setError('20 références au maximum.');
      return;
    }
    onChange([...value, ref]);
    setBook('');
    setVerse('');
    setError(null);
  };

  return (
    <Stack gap="xs">
      <Text className={classes.label}>Versets de la Bible</Text>
      <Text size="sm" c="dimmed" mt={-6}>
        Facultatif. Choisissez le livre, écrivez le chapitre et les versets, puis appuyez sur « Ajouter ».
      </Text>
      <Group align="flex-start" gap="sm" wrap="wrap">
        <Autocomplete
          aria-label="Livre de la Bible"
          placeholder="Livre, ex : Jean"
          data={BIBLE_BOOKS}
          value={book}
          onChange={(v) => {
            setBook(v);
            setError(null);
          }}
          limit={8}
          size="md"
          style={{ flex: '2 1 200px' }}
        />
        <TextInput
          aria-label="Chapitre et versets"
          placeholder="Chapitre:versets, ex : 3:16"
          value={verse}
          onChange={(e) => {
            setVerse(e.currentTarget.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          size="md"
          inputMode="text"
          style={{ flex: '1 1 140px' }}
        />
        <Button size="md" variant="light" leftSection={<IconPlus size={18} />} onClick={add}>
          Ajouter
        </Button>
      </Group>
      {error && (
        <Text size="sm" c="orange.8" role="alert">
          {error}
        </Text>
      )}
      {value.length > 0 && (
        <Group gap="xs">
          {value.map((ref) => (
            <Pill key={ref} size="lg" withRemoveButton onRemove={() => onChange(value.filter((r) => r !== ref))} removeButtonProps={{ 'aria-label': `Retirer ${ref}` }}>
              {ref}
            </Pill>
          ))}
        </Group>
      )}
    </Stack>
  );
}

// ── Thèmes ────────────────────────────────────

const THEME_ICONS: Record<string, Icon> = {
  faith: IconCross,
  prayer: IconPray,
  family: IconHomeHeart,
  healing: IconFirstAidKit,
  finance: IconCoin,
  youth: IconMoodKid,
  worship: IconMusic,
  evangelism: IconSpeakerphone,
  'holy-spirit': IconFlame,
  hope: IconSunrise,
  wisdom: IconBulb,
  'christian-life': IconBible,
};

/** Thèmes en grosses pastilles avec icône ; 3 au maximum. */
export function ThemeChipsField({
  themes,
  value,
  onChange,
  max,
}: {
  themes: (PublicTheme | { id: string; name: string; iconKey: string })[];
  value: string[];
  onChange: (v: string[]) => void;
  max: number;
}) {
  const full = value.length >= max;
  return (
    <Stack gap="xs">
      <Text className={classes.label}>Thèmes</Text>
      <Text size="sm" c="dimmed" mt={-6}>
        Facultatif, {max} au maximum. Ils aident les fidèles à trouver ce message selon leur besoin.
        {full ? ' Retirez un thème pour en choisir un autre.' : ''}
      </Text>
      <SimpleGrid cols={{ base: 2, xs: 3, md: 4 }} spacing="xs">
        {themes.map((t) => {
          const checked = value.includes(t.id);
          const ThemeIcon = THEME_ICONS[t.iconKey] ?? IconTag;
          const disabled = !checked && full;
          return (
            <UnstyledButton
              key={t.id}
              className={classes.themeChip}
              data-checked={checked || undefined}
              data-disabled={disabled || undefined}
              aria-pressed={checked}
              disabled={disabled}
              onClick={() => onChange(checked ? value.filter((id) => id !== t.id) : [...value, t.id])}
            >
              <ThemeIcon size={22} stroke={1.6} />
              <span style={{ flex: 1, minWidth: 0 }}>{t.name}</span>
              {checked && <IconCheck size={18} />}
            </UnstyledButton>
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
