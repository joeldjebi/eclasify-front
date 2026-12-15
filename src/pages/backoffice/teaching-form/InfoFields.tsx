import { Box, Button, Collapse, Group, Select, Stack, Switch, Text, Textarea, TextInput } from '@mantine/core';
import type { UseFormReturnType } from '@mantine/form';
import { IconChevronDown } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useState } from 'react';
import type { PublicTheme, Teaching } from '@/api/types';
import { ContentLanguageField } from '@/components/ContentLanguageField';
import editorClasses from '../teaching-editor/editor.module.css';
import { BibleReferencesField, ThemeChipsField } from '../teaching-editor/fields';
import { ImageSection } from '../teaching-editor/sections';
import { EPISODE_SUMMARY_MAX, MAX_THEMES, type TeachingForm } from '../teaching-editor/useTeachingEditor';
import classes from './form.module.css';

type Form = UseFormReturnType<TeachingForm>;

/**
 * Informations du message. Message seul : tout est visible. Épisode d'une série ou d'un podcast :
 * le titre et une petite description sont mis en avant ; le reste (prédicateur, date, versets,
 * thèmes, image, langue) est repris de la série et rangé dans « Plus d'options ».
 */
export function InfoFields({
  form,
  episode,
  seriesLabel,
  branchId,
  teaching,
  themes,
  extraThemes = [],
  isManager,
  preacherOptions,
  today,
  forceOpen = false,
}: {
  form: Form;
  /** Épisode d'une série ou d'un podcast */
  episode: boolean;
  /** « la série « La foi en 5 étapes » » : d'où viennent les valeurs reprises */
  seriesLabel?: string;
  branchId: string;
  teaching?: Teaching;
  themes: PublicTheme[];
  extraThemes?: { id: string; name: string; iconKey: string }[];
  isManager: boolean;
  preacherOptions: { value: string; label: string }[];
  /** Aujourd'hui (AAAA-MM-JJ), borne de la date du message */
  today: string;
  /** Ouvre « Plus d'options » (lien « Corriger » vers un de ces champs) */
  forceOpen?: boolean;
}) {
  const [more, setMore] = useState(false);
  // Lien « Modifier » vers un champ rangé dans « Plus d'options » : on l'ouvre et il reste ouvert
  if (forceOpen && !more) setMore(true);
  const open = more || forceOpen;
  const v = form.values;
  const preacherLabel = preacherOptions.find((o) => o.value === (v.preacherId ?? preacherOptions[0]?.value))?.label ?? 'Vous';

  const title = (
    <TextInput
      id="teaching-title"
      label={episode ? 'Titre de l’épisode' : 'Titre du message'}
      description="Le titre que les fidèles verront dans l’application."
      placeholder="Ex. : La foi qui déplace les montagnes"
      withAsterisk
      size="md"
      maxLength={150}
      {...form.getInputProps('title')}
    />
  );

  const description = episode ? (
    <Textarea
      id="teaching-description"
      label="Petite description"
      description="Facultatif, mais conseillé : chaque épisode porte son propre message."
      placeholder="En une ou deux phrases, de quoi parle ce message ?"
      autosize
      minRows={3}
      maxRows={6}
      size="md"
      maxLength={EPISODE_SUMMARY_MAX}
      {...form.getInputProps('description')}
    />
  ) : (
    <Textarea
      id="teaching-description"
      label="Courte présentation"
      description="Facultatif. Deux ou trois phrases pour donner envie d’écouter."
      placeholder="Ex. : Dans ce message, le pasteur nous montre comment garder la foi dans l’épreuve."
      autosize
      minRows={3}
      maxRows={8}
      size="md"
      maxLength={2000}
      {...form.getInputProps('description')}
    />
  );

  const preacher = isManager ? (
    <Select
      id="teaching-preacher"
      label="Prédicateur"
      description="La personne qui a prêché ce message."
      data={preacherOptions}
      size="md"
      allowDeselect={false}
      searchable={preacherOptions.length > 6}
      {...form.getInputProps('preacherId')}
      value={v.preacherId ?? preacherOptions[0]?.value ?? null}
    />
  ) : (
    <div>
      <Text className={editorClasses.label}>Prédicateur</Text>
      <Text size="sm" c="dimmed">
        {preacherLabel}
      </Text>
    </div>
  );

  const date = (
    <TextInput
      id="teaching-date"
      type="date"
      label="Date du message"
      description="Le jour où il a été prêché (culte, réunion…)."
      size="md"
      max={today}
      w={{ base: '100%', xs: 240 }}
      {...form.getInputProps('preachedOn')}
    />
  );

  const secondary = (
    <Stack gap="xl">
      <Group align="flex-start" gap="xl" wrap="wrap" grow>
        <Box style={{ flex: '1 1 260px' }}>{preacher}</Box>
        <Box style={{ flex: '1 1 220px' }}>{date}</Box>
      </Group>
      <BibleReferencesField value={v.bibleReferences} onChange={(x) => form.setFieldValue('bibleReferences', x)} />
      <ThemeChipsField themes={[...themes, ...extraThemes]} value={v.themeIds} onChange={(x) => form.setFieldValue('themeIds', x)} max={MAX_THEMES} />
      <div>
        <Text className={editorClasses.label}>Image (pochette)</Text>
        <Text size="sm" c="dimmed" mb="xs">
          Facultatif. {episode ? 'Sinon, on utilise celle de la série ou du podcast.' : 'Sinon, une image est choisie ou créée automatiquement.'}
        </Text>
        <ImageSection form={form} branchId={branchId} teaching={teaching} />
      </div>
      <ContentLanguageField
        id="teaching-language"
        value={v.language}
        onChange={(x) => form.setFieldValue('language', x)}
        description={episode ? 'Par défaut, celle de la série. Les fidèles peuvent filtrer les messages par langue.' : 'Français par défaut. Les fidèles peuvent filtrer les messages par langue.'}
      />
      <Switch
        id="teaching-comments"
        size="md"
        label="Autoriser les commentaires"
        description="Les fidèles connectés pourront commenter ce message dans l’application. Vous pourrez changer d’avis plus tard."
        checked={v.commentsEnabled}
        onChange={(e) => form.setFieldValue('commentsEnabled', e.currentTarget.checked)}
      />
    </Stack>
  );

  if (!episode) {
    return (
      <Stack gap="xl">
        {title}
        {description}
        {secondary}
      </Stack>
    );
  }

  return (
    <Stack gap="xl">
      {title}
      <div>
        {description}
        <Text id="teaching-description-count" size="xs" c={v.description.length >= EPISODE_SUMMARY_MAX ? 'orange.8' : 'dimmed'} ta="right" mt={4} aria-live="polite">
          {v.description.length} / {EPISODE_SUMMARY_MAX} caractères
        </Text>
      </div>
      <div className={classes.panel}>
        <Group justify="space-between" wrap="wrap" gap="xs">
          <Text size="sm">
            Le reste est repris {seriesLabel ?? 'de la série'} : prédicateur <b>{preacherLabel.replace(' (moi)', '')}</b>
            {v.themeIds.length ? `, ${v.themeIds.length} thème${v.themeIds.length > 1 ? 's' : ''}` : ''}
            {v.preachedOn ? `, message du ${dayjs(v.preachedOn).format('D MMMM YYYY')}` : ''}
            {v.language === 'en' ? ', en anglais' : ''}.
          </Text>
          <Button
            variant="subtle"
            size="sm"
            px={6}
            rightSection={<IconChevronDown size={16} style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 150ms' }} />}
            onClick={() => setMore((m) => !m)}
            aria-expanded={open}
            aria-controls="teaching-more"
          >
            {open ? 'Moins d’options' : 'Plus d’options'}
          </Button>
        </Group>
      </div>
      <Collapse expanded={open} id="teaching-more">
        {secondary}
      </Collapse>
    </Stack>
  );
}
