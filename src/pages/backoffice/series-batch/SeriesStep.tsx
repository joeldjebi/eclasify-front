import { Alert, Box, Group, SegmentedControl, Select, SimpleGrid, Stack, Text, Textarea, TextInput, UnstyledButton } from '@mantine/core';
import { IconInfoCircle, IconPlaylistAdd, IconPlaylist } from '@tabler/icons-react';
import type { PublicTheme, Series } from '@/api/types';
import { ContentLanguageField } from '@/components/ContentLanguageField';
import { MediaUploader } from '@/components/MediaUploader';
import { useT } from '@/i18n';
import editorClasses from '../teaching-editor/editor.module.css';
import { ThemeChipsField } from '../teaching-editor/fields';
import { MAX_THEMES } from '../teaching-editor/useTeachingEditor';
import type { SeriesBatch } from './useSeriesBatch';

/** Étape 1 « La série » : série existante ou nouvelle, et valeurs reprises par chaque épisode. */
export function SeriesStep({
  batch,
  branchOptions,
  seriesList,
  isManager,
  preacherOptions,
  themes,
  errors,
}: {
  batch: SeriesBatch;
  branchOptions: { value: string; label: string }[];
  seriesList: Series[];
  isManager: boolean;
  preacherOptions: { value: string; label: string }[];
  themes: PublicTheme[];
  errors: { title?: string; seriesId?: string };
}) {
  const { series: s, setSeries } = batch;
  const { t } = useT();
  const set = (patch: Partial<typeof s>) => setSeries((cur) => ({ ...cur, ...patch }));
  // Une fois la série choisie et enregistrée, on ne change plus de série ni de branche
  const locked = Boolean(s.seriesId);
  const editable = s.choice === 'new';
  const others = seriesList;

  return (
    <Stack gap="xl">
      {branchOptions.length > 1 && (
        <Select
          label={t('seriesBatch.seriesStep.branch')}
          description={t('seriesBatch.seriesStep.branchDescription')}
          size="md"
          data={branchOptions}
          value={s.branchId}
          onChange={(v) => v && set({ branchId: v, seriesId: null })}
          allowDeselect={false}
          disabled={locked}
        />
      )}

      {!locked && (
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm" role="radiogroup" aria-label={t('seriesBatch.seriesStep.whichSeries')}>
          <UnstyledButton
            className={editorClasses.choice}
            data-checked={s.choice === 'new' || undefined}
            role="radio"
            aria-checked={s.choice === 'new'}
            disabled={!isManager}
            onClick={() => set({ choice: 'new', seriesId: null })}
            style={!isManager ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
          >
            <IconPlaylistAdd size={26} color="var(--mantine-color-blue-6)" style={{ flexShrink: 0 }} />
            <Box>
              <Text fw={700}>{t('seriesBatch.seriesStep.createNew')}</Text>
              <Text size="sm" c="dimmed">
                {isManager ? t('seriesBatch.seriesStep.createNewDescription') : t('seriesBatch.seriesStep.managersOnly')}
              </Text>
            </Box>
          </UnstyledButton>
          <UnstyledButton
            className={editorClasses.choice}
            data-checked={s.choice === 'existing' || undefined}
            role="radio"
            aria-checked={s.choice === 'existing'}
            onClick={() => set({ choice: 'existing' })}
          >
            <IconPlaylist size={26} color="var(--mantine-color-blue-6)" style={{ flexShrink: 0 }} />
            <Box>
              <Text fw={700}>{t('seriesBatch.seriesStep.addExisting')}</Text>
              <Text size="sm" c="dimmed">
                {t('seriesBatch.seriesStep.addExistingDescription')}
              </Text>
            </Box>
          </UnstyledButton>
        </SimpleGrid>
      )}

      {s.choice === 'existing' && !locked && (
        others.length === 0 ? (
          <Alert color="blue" radius="lg" icon={<IconInfoCircle size={20} />}>
            {t('seriesBatch.seriesStep.noSeries')}{' '}
            {isManager ? t('seriesBatch.seriesStep.noSeriesManager') : t('seriesBatch.seriesStep.noSeriesOther')}
          </Alert>
        ) : (
          <Select
            label={t('seriesBatch.seriesStep.seriesOrPodcast')}
            placeholder={t('seriesBatch.seriesStep.pickFromList')}
            withAsterisk
            size="md"
            searchable
            data={others.map((x) => ({
              value: x.id,
              label: `${x.title}${x._count?.teachings ? ` (${t('seriesBatch.episodeCount', { count: x._count.teachings })})` : ''}${x.isDraft ? ` · ${t('seriesBatch.seriesStep.inPreparation')}` : ''}`,
            }))}
            value={s.seriesId}
            onChange={(v) => {
              const chosen = seriesList.find((x) => x.id === v);
              set({
                seriesId: v,
                title: chosen?.title ?? '',
                description: chosen?.description ?? '',
                type: chosen?.type ?? 'SERIES',
                coverId: chosen?.coverId ?? null,
                language: chosen?.language ?? 'fr',
              });
            }}
            error={errors.seriesId}
            nothingFoundMessage={t('seriesBatch.seriesStep.noMatch')}
          />
        )
      )}

      {locked && !editable && (
        <Alert color="blue" radius="lg" icon={<IconPlaylist size={20} />}>
          {t('seriesBatch.seriesStep.locked', { title: s.title })}
        </Alert>
      )}

      {editable && (
        <>
          <div>
            <Text className={editorClasses.label} mb={6}>
              {t('seriesBatch.seriesStep.type')}
            </Text>
            <SegmentedControl
              fullWidth
              size="md"
              value={s.type}
              onChange={(v) => set({ type: v as typeof s.type })}
              data={[
                { value: 'SERIES', label: t('labels.seriesType.SERIES') },
                { value: 'PODCAST', label: t('labels.seriesType.PODCAST') },
              ]}
            />
          </div>
          <TextInput
            label={s.type === 'PODCAST' ? t('seriesBatch.seriesStep.podcastName') : t('seriesBatch.seriesStep.seriesName')}
            description={t('seriesBatch.seriesStep.nameDescription')}
            placeholder={t('seriesBatch.seriesStep.namePlaceholder')}
            withAsterisk
            size="md"
            maxLength={150}
            value={s.title}
            onChange={(e) => set({ title: e.currentTarget.value })}
            error={errors.title}
          />
          <Textarea
            label={t('seriesBatch.seriesStep.intro')}
            description={t('seriesBatch.seriesStep.introDescription')}
            autosize
            minRows={2}
            maxRows={6}
            size="md"
            maxLength={2000}
            value={s.description}
            onChange={(e) => set({ description: e.currentTarget.value })}
          />
          {s.branchId && (
            <div>
              <Text className={editorClasses.label}>{t('seriesBatch.seriesStep.cover')}</Text>
              <Text size="sm" c="dimmed" mb="xs">
                {t('seriesBatch.seriesStep.coverDescription')}
              </Text>
              <MediaUploader branchId={s.branchId} kind="IMAGE" mediaId={s.coverId} onUploaded={(m) => set({ coverId: m.id })} compact />
            </div>
          )}
        </>
      )}

      <Stack gap="lg" pt="sm" style={{ borderTop: '1px solid var(--app-border)' }}>
        <div>
          <Text fw={700} size="lg">
            {t('seriesBatch.seriesStep.forAll')}
          </Text>
          <Text size="sm" c="dimmed">
            {t('seriesBatch.seriesStep.forAllDescription')}
          </Text>
        </div>
        <div>
          <Text className={editorClasses.label} mb={6}>
            {t('seriesBatch.seriesStep.format')}
          </Text>
          <SegmentedControl
            size="md"
            value={s.format}
            onChange={(v) => set({ format: v as 'AUDIO' | 'VIDEO' })}
            data={[
              { value: 'AUDIO', label: t('labels.mediaKind.AUDIO') },
              { value: 'VIDEO', label: t('labels.mediaKind.VIDEO') },
            ]}
          />
        </div>
        {isManager ? (
          <Select
            label={t('seriesBatch.seriesStep.preacher')}
            description={t('seriesBatch.seriesStep.preacherDescription')}
            data={preacherOptions}
            size="md"
            allowDeselect={false}
            value={s.preacherId ?? preacherOptions[0]?.value ?? null}
            onChange={(v) => set({ preacherId: v })}
          />
        ) : (
          <Group gap="xs">
            <Text fw={600}>{t('seriesBatch.seriesStep.preacherInline')}</Text>
            <Text>{preacherOptions[0]?.label ?? t('seriesBatch.seriesStep.you')}</Text>
          </Group>
        )}
        <ThemeChipsField themes={themes} value={s.themeIds} onChange={(v) => set({ themeIds: v })} max={MAX_THEMES} />
        <ContentLanguageField
          id="batch-language"
          label={t('seriesBatch.seriesStep.language')}
          description={editable ? t('seriesBatch.seriesStep.languageNew') : t('seriesBatch.seriesStep.languageExisting')}
          value={s.language}
          onChange={(language) => set({ language })}
        />
      </Stack>
    </Stack>
  );
}
