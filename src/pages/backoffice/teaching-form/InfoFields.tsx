import { Box, Button, Collapse, Group, Select, Stack, Switch, Text, Textarea, TextInput } from '@mantine/core';
import type { UseFormReturnType } from '@mantine/form';
import { IconChevronDown } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useState } from 'react';
import type { PublicTheme, Teaching } from '@/api/types';
import { ContentLanguageField } from '@/components/ContentLanguageField';
import { useT } from '@/i18n';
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
  const { t, tr, lang } = useT();
  const [more, setMore] = useState(false);
  // Lien « Modifier » vers un champ rangé dans « Plus d'options » : on l'ouvre et il reste ouvert
  if (forceOpen && !more) setMore(true);
  const open = more || forceOpen;
  const v = form.values;
  const preacherLabel = preacherOptions.find((o) => o.value === (v.preacherId ?? preacherOptions[0]?.value))?.label ?? t('teachingForm.info.you');

  const title = (
    <TextInput
      id="teaching-title"
      label={episode ? t('teachingForm.info.episodeTitle') : t('teachingForm.info.messageTitle')}
      description={t('teachingForm.info.titleDescription')}
      placeholder={t('teachingForm.info.titlePlaceholder')}
      withAsterisk
      size="md"
      maxLength={150}
      {...form.getInputProps('title')}
    />
  );

  const description = episode ? (
    <Textarea
      id="teaching-description"
      label={t('teachingForm.info.shortDescription')}
      description={t('teachingForm.info.shortDescriptionHelp')}
      placeholder={t('teachingForm.info.shortDescriptionPlaceholder')}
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
      label={t('teachingForm.info.presentation')}
      description={t('teachingForm.info.presentationHelp')}
      placeholder={t('teachingForm.info.presentationPlaceholder')}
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
      label={t('teachingForm.info.preacher')}
      description={t('teachingForm.info.preacherHelp')}
      data={preacherOptions}
      size="md"
      allowDeselect={false}
      searchable={preacherOptions.length > 6}
      {...form.getInputProps('preacherId')}
      value={v.preacherId ?? preacherOptions[0]?.value ?? null}
    />
  ) : (
    <div>
      <Text className={editorClasses.label}>{t('teachingForm.info.preacher')}</Text>
      <Text size="sm" c="dimmed">
        {preacherLabel}
      </Text>
    </div>
  );

  const date = (
    <TextInput
      id="teaching-date"
      type="date"
      label={t('teachingForm.info.date')}
      description={t('teachingForm.info.dateHelp')}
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
        <Text className={editorClasses.label}>{t('teachingForm.info.image')}</Text>
        <Text size="sm" c="dimmed" mb="xs">
          {episode ? t('teachingForm.info.imageHelpEpisode') : t('teachingForm.info.imageHelpSingle')}
        </Text>
        <ImageSection form={form} branchId={branchId} teaching={teaching} />
      </div>
      <ContentLanguageField
        id="teaching-language"
        value={v.language}
        onChange={(x) => form.setFieldValue('language', x)}
        description={episode ? t('teachingForm.info.languageHelpEpisode') : t('teachingForm.info.languageHelpSingle')}
      />
      <Switch
        id="teaching-comments"
        size="md"
        label={t('teachingForm.info.comments')}
        description={t('teachingForm.info.commentsHelp')}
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
          {t('teachingForm.info.charCount', { count: v.description.length, max: EPISODE_SUMMARY_MAX })}
        </Text>
      </div>
      <div className={classes.panel}>
        <Group justify="space-between" wrap="wrap" gap="xs">
          <Text size="sm">
            {tr(
              'teachingForm.info.inherited',
              { preacher: <b>{preacherLabel.replace(t('teachingForm.me', { name: '' }), '')}</b> },
              {
                source: seriesLabel ?? t('teachingForm.info.fromSeries'),
                details: [
                  v.themeIds.length ? t('teachingForm.info.themes', { count: v.themeIds.length }) : '',
                  v.preachedOn ? t('teachingForm.info.preachedOn', { date: dayjs(v.preachedOn).format(lang === 'en' ? 'MMMM D, YYYY' : 'D MMMM YYYY') }) : '',
                  v.language !== lang ? t(v.language === 'en' ? 'teachingForm.info.inEnglish' : 'teachingForm.info.inFrench') : '',
                ].join(''),
              },
            )}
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
            {open ? t('teachingForm.info.fewerOptions') : t('teachingForm.info.moreOptions')}
          </Button>
        </Group>
      </div>
      <Collapse expanded={open} id="teaching-more">
        {secondary}
      </Collapse>
    </Stack>
  );
}
