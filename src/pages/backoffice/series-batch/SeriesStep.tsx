import { Alert, Box, Group, SegmentedControl, Select, SimpleGrid, Stack, Text, Textarea, TextInput, UnstyledButton } from '@mantine/core';
import { IconInfoCircle, IconPlaylistAdd, IconPlaylist } from '@tabler/icons-react';
import type { PublicTheme, Series } from '@/api/types';
import { ContentLanguageField } from '@/components/ContentLanguageField';
import { MediaUploader } from '@/components/MediaUploader';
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
  const set = (patch: Partial<typeof s>) => setSeries((cur) => ({ ...cur, ...patch }));
  // Une fois la série choisie et enregistrée, on ne change plus de série ni de branche
  const locked = Boolean(s.seriesId);
  const editable = s.choice === 'new';
  const others = seriesList;

  return (
    <Stack gap="xl">
      {branchOptions.length > 1 && (
        <Select
          label="Branche"
          description="L’église ou la branche où ces messages ont été prêchés."
          size="md"
          data={branchOptions}
          value={s.branchId}
          onChange={(v) => v && set({ branchId: v, seriesId: null })}
          allowDeselect={false}
          disabled={locked}
        />
      )}

      {!locked && (
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm" role="radiogroup" aria-label="Quelle série ?">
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
              <Text fw={700}>Créer une nouvelle série</Text>
              <Text size="sm" c="dimmed">
                {isManager ? 'Donnez-lui un nom, une image et une courte présentation.' : 'Réservé aux responsables de la branche.'}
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
              <Text fw={700}>Compléter une série existante</Text>
              <Text size="sm" c="dimmed">
                Les nouveaux épisodes se placent à la suite des épisodes déjà publiés.
              </Text>
            </Box>
          </UnstyledButton>
        </SimpleGrid>
      )}

      {s.choice === 'existing' && !locked && (
        others.length === 0 ? (
          <Alert color="blue" radius="lg" icon={<IconInfoCircle size={20} />}>
            Cette branche n’a pas encore de série.{' '}
            {isManager ? 'Choisissez « Créer une nouvelle série ».' : 'Demandez à votre responsable d’en créer une dans « Séries et podcasts ».'}
          </Alert>
        ) : (
          <Select
            label="Série ou podcast"
            placeholder="Choisissez dans la liste"
            withAsterisk
            size="md"
            searchable
            data={others.map((x) => ({
              value: x.id,
              label: `${x.title}${x._count?.teachings ? ` (${x._count.teachings} épisode${x._count.teachings > 1 ? 's' : ''})` : ''}${x.isDraft ? ' · en préparation' : ''}`,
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
            nothingFoundMessage="Aucune série ne correspond"
          />
        )
      )}

      {locked && !editable && (
        <Alert color="blue" radius="lg" icon={<IconPlaylist size={20} />}>
          Les épisodes seront ajoutés à « {s.title} ». Pour changer de série, recommencez depuis « Nouvel enseignement ».
        </Alert>
      )}

      {editable && (
        <>
          <div>
            <Text className={editorClasses.label} mb={6}>
              Type
            </Text>
            <SegmentedControl
              fullWidth
              size="md"
              value={s.type}
              onChange={(v) => set({ type: v as typeof s.type })}
              data={[
                { value: 'SERIES', label: 'Série de prédications' },
                { value: 'PODCAST', label: 'Podcast' },
              ]}
            />
          </div>
          <TextInput
            label={s.type === 'PODCAST' ? 'Nom du podcast' : 'Nom de la série'}
            description="Le nom que les fidèles verront dans l’application."
            placeholder="Ex : La foi en action"
            withAsterisk
            size="md"
            maxLength={150}
            value={s.title}
            onChange={(e) => set({ title: e.currentTarget.value })}
            error={errors.title}
          />
          <Textarea
            label="Courte présentation"
            description="Facultatif. De quoi parle cette série ?"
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
              <Text className={editorClasses.label}>Pochette</Text>
              <Text size="sm" c="dimmed" mb="xs">
                Facultatif. Une image carrée, utilisée pour tous les épisodes qui n’ont pas la leur.
              </Text>
              <MediaUploader branchId={s.branchId} kind="IMAGE" mediaId={s.coverId} onUploaded={(m) => set({ coverId: m.id })} compact />
            </div>
          )}
        </>
      )}

      <Stack gap="lg" pt="sm" style={{ borderTop: '1px solid var(--app-border)' }}>
        <div>
          <Text fw={700} size="lg">
            Pour tous les épisodes
          </Text>
          <Text size="sm" c="dimmed">
            Ces choix s’appliquent à chaque épisode ; vous pourrez en changer un en particulier à l’étape suivante.
          </Text>
        </div>
        <div>
          <Text className={editorClasses.label} mb={6}>
            Format des épisodes
          </Text>
          <SegmentedControl
            size="md"
            value={s.format}
            onChange={(v) => set({ format: v as 'AUDIO' | 'VIDEO' })}
            data={[
              { value: 'AUDIO', label: 'Audio' },
              { value: 'VIDEO', label: 'Vidéo' },
            ]}
          />
        </div>
        {isManager ? (
          <Select
            label="Prédicateur"
            description="La personne qui prêche dans ces épisodes."
            data={preacherOptions}
            size="md"
            allowDeselect={false}
            value={s.preacherId ?? preacherOptions[0]?.value ?? null}
            onChange={(v) => set({ preacherId: v })}
          />
        ) : (
          <Group gap="xs">
            <Text fw={600}>Prédicateur :</Text>
            <Text>{preacherOptions[0]?.label ?? 'Vous'}</Text>
          </Group>
        )}
        <ThemeChipsField themes={themes} value={s.themeIds} onChange={(v) => set({ themeIds: v })} max={MAX_THEMES} />
        <ContentLanguageField
          id="batch-language"
          label="Langue des épisodes"
          description={editable ? 'Celle de la série ; un épisode peut en avoir une autre (« Plus d’options »).' : 'Par défaut, celle de la série ; un épisode peut en avoir une autre (« Plus d’options »).'}
          value={s.language}
          onChange={(language) => set({ language })}
        />
      </Stack>
    </Stack>
  );
}
