import { Alert, Badge, Box, Button, Group, NumberInput, Skeleton, Stack, Text, Textarea, TextInput, UnstyledButton } from '@mantine/core';
import { IconCheck, IconInfoCircle, IconPlus, IconSearch } from '@tabler/icons-react';
import { useState } from 'react';
import type { Series } from '@/api/types';
import { ContentLanguageField } from '@/components/ContentLanguageField';
import { MediaUploader } from '@/components/MediaUploader';
import { t as translate, useT } from '@/i18n';
import { coverBackground } from '@/utils/covers';
import { formatShortDate } from '@/utils/format';
import editorClasses from '../teaching-editor/editor.module.css';
import classes from './form.module.css';
import { kindToSeriesType, kindWords, type TeachingKind } from './kinds';
import { emptyNewSeries, type NewSeriesDraft, useCreateSeries } from './newSeries';

const episodes = (n: number) => translate('teachingForm.series.episodes', { count: n });
const lastLabel = (last: { episodeNumber: number | null; title: string }) =>
  translate('teachingForm.series.last', {
    number: last.episodeNumber ? translate('teachingForm.series.lastNumber', { n: last.episodeNumber }) : '',
    title: last.title,
  });

/** Petite pochette carrée (image de la série, sinon couleur générée avec l'initiale). */
export function SeriesCover({ series, size = 56 }: { series: Pick<Series, 'id' | 'title' | 'coverUrl'>; size?: number }) {
  return (
    <span className={classes.cover} style={{ width: size, height: size, background: coverBackground(series.id) }} aria-hidden>
      {series.coverUrl ? <img src={series.coverUrl} alt="" /> : <Text fw={700} c="white">{series.title.charAt(0).toLocaleUpperCase()}</Text>}
    </span>
  );
}

/**
 * Choix de la série ou du podcast : liste avec recherche, pochette, nombre d'épisodes et dernier
 * épisode ; ou création en ligne (nom, présentation, pochette). Le numéro d'épisode suivant est
 * proposé automatiquement et reste modifiable.
 */
export function SeriesPicker({
  kind,
  branchId,
  seriesList,
  loading,
  isManager,
  seriesId,
  episodeNumber,
  onSelect,
  onEpisodeChange,
  newSeries,
  onNewSeriesChange,
  error,
  currentTeachingId,
}: {
  /** Fiche d'un enseignement existant : il ne compte pas dans le numéro proposé */
  currentTeachingId?: string;
  kind: Exclude<TeachingKind, 'single'>;
  branchId: string;
  seriesList: Series[];
  loading: boolean;
  isManager: boolean;
  seriesId: string | null;
  episodeNumber: number | '';
  onSelect: (s: Series | null) => void;
  onEpisodeChange: (n: number | '') => void;
  newSeries: NewSeriesDraft;
  onNewSeriesChange: (d: NewSeriesDraft) => void;
  error?: string;
}) {
  const { t } = useT();
  const w = kindWords(kind);
  const type = kindToSeriesType(kind);
  const [search, setSearch] = useState('');
  const [browsing, setBrowsing] = useState(false);
  const create = useCreateSeries(branchId);
  const ofType = seriesList.filter((s) => s.type === type);
  const otherCount = seriesList.length - ofType.length;
  const words = search.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const shown = ofType.filter((s) => words.every((x) => `${s.title} ${s.description ?? ''}`.toLocaleLowerCase().includes(x)));
  const selected = seriesList.find((s) => s.id === seriesId) ?? null;
  const setNew = (patch: Partial<NewSeriesDraft>) => onNewSeriesChange({ ...newSeries, ...patch });

  const createNow = async () => {
    if (newSeries.title.trim().length < 2) return;
    const s = await create.mutateAsync({ kind, draft: newSeries }).catch(() => null);
    if (!s) return;
    onSelect(s);
    onEpisodeChange(1);
    onNewSeriesChange(emptyNewSeries());
  };

  if (loading) {
    return (
      <Stack gap="sm" aria-busy="true" aria-label={t('teachingForm.series.loading')}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={80} radius="lg" />
        ))}
      </Stack>
    );
  }

  // ── Série choisie : rappel et numéro d'épisode ──
  if (selected && !browsing) {
    const last = selected.lastEpisode;
    // L'enseignement fait déjà partie de cette série : on garde son numéro
    const already = Boolean(currentTeachingId);
    const proposed = already ? episodeNumber : (selected.nextEpisodeNumber ?? (selected._count?.teachings ?? 0) + 1);
    return (
      <Stack gap="md">
        <div className={classes.seriesCard} data-checked>
          <SeriesCover series={selected} />
          <Box style={{ flex: 1, minWidth: 0 }}>
            <Group gap="xs" wrap="nowrap">
              <IconCheck size={18} color="var(--app-accent-text)" style={{ flexShrink: 0 }} />
              <Text fw={700} truncate>
                {selected.title}
              </Text>
            </Group>
            <Text size="sm" c="dimmed">
              {episodes(selected._count?.teachings ?? 0)}
              {last ? lastLabel(last) : ''}
            </Text>
          </Box>
          <Button variant="subtle" onClick={() => setBrowsing(true)}>
            {t('common.change')}
          </Button>
        </div>
        <Group align="flex-end" gap="md" wrap="wrap">
          <NumberInput
            id="teaching-episode"
            label={t('teachingForm.series.episodeNumber')}
            min={1}
            max={9999}
            allowDecimal={false}
            size="md"
            w={190}
            value={episodeNumber}
            onChange={(v) => onEpisodeChange(typeof v === 'number' ? v : '')}
          />
          <Text size="sm" c="dimmed" style={{ flex: '1 1 240px' }} pb={10}>
            {already
              ? t('teachingForm.series.keepNumber', { the: w.the })
              : episodeNumber === proposed
                ? last
                  ? t('teachingForm.series.proposedAfter', { title: last.title })
                  : t('teachingForm.series.proposedAfterPrevious')
                : t('teachingForm.series.proposedNumber', { n: proposed, the: w.the })}
          </Text>
        </Group>
      </Stack>
    );
  }

  // ── Liste et création ──
  return (
    <Stack gap="md">
      {(ofType.length > 4 || search) && (
        <TextInput
          aria-label={t('teachingForm.series.search', { a: w.a })}
          placeholder={t('teachingForm.series.searchPlaceholder', { a: w.a })}
          leftSection={<IconSearch size={18} />}
          size="md"
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />
      )}

      {ofType.length === 0 && !newSeries.open && (
        <Alert color="blue" radius="lg" icon={<IconInfoCircle size={20} />}>
          {kind === 'podcast' ? t('teachingForm.series.noPodcast') : t('teachingForm.series.noSeries')}{' '}
          {isManager
            ? t(kind === 'podcast' ? 'teachingForm.series.createPodcastBelow' : 'teachingForm.series.createSeriesBelow')
            : t(kind === 'podcast' ? 'teachingForm.series.askPodcast' : 'teachingForm.series.askSeries')}
          {otherCount > 0
            ? t(kind === 'podcast' ? 'teachingForm.series.otherSeries' : 'teachingForm.series.otherPodcasts', { count: otherCount })
            : ''}
        </Alert>
      )}

      {shown.length > 0 && (
        <Stack gap="xs" role="radiogroup" aria-label={t('teachingForm.series.choose', { the: w.the })} aria-describedby={error ? 'teaching-series-error' : undefined}>
          {shown.map((s, i) => {
            const n = s._count?.teachings ?? 0;
            const last = s.lastEpisode;
            const checked = s.id === seriesId;
            return (
              <UnstyledButton
                key={s.id}
                id={i === 0 ? 'teaching-series' : undefined}
                className={classes.seriesCard}
                data-checked={checked || undefined}
                role="radio"
                aria-checked={checked}
                onClick={() => {
                  onSelect(s);
                  onEpisodeChange(s.nextEpisodeNumber ?? n + 1);
                  setBrowsing(false);
                  if (newSeries.open) onNewSeriesChange(emptyNewSeries());
                }}
              >
                <SeriesCover series={s} />
                <Box style={{ flex: 1, minWidth: 0 }}>
                  <Group gap="xs" wrap="nowrap">
                    <Text fw={700} truncate>
                      {s.title}
                    </Text>
                    {s.isDraft && (
                      <Badge size="sm" variant="light" color="gray" style={{ flexShrink: 0 }}>
                        {t('teachingForm.series.preparing')}
                      </Badge>
                    )}
                  </Group>
                  <Text size="sm" c="dimmed" lineClamp={1}>
                    {episodes(n)}
                    {last ? `${lastLabel(last)}${last.publishedAt ? `, ${formatShortDate(last.publishedAt)}` : ''}` : ''}
                  </Text>
                </Box>
                <Text size="sm" fw={600} c="var(--app-accent-text)" style={{ flexShrink: 0 }} visibleFrom="xs">
                  {t('teachingForm.series.episode', { n: s.nextEpisodeNumber ?? n + 1 })}
                </Text>
              </UnstyledButton>
            );
          })}
        </Stack>
      )}
      {search && shown.length === 0 && ofType.length > 0 && (
        <Text size="sm" c="dimmed">
          {t('teachingForm.series.noMatch', { search })}
        </Text>
      )}

      {isManager &&
        (newSeries.open ? (
          <Box className={classes.panel}>
            <Text fw={700} mb="sm">
              {w.new}
            </Text>
            <Stack gap="md">
              <TextInput
                id="teaching-new-series"
                label={w.name}
                description={t('teachingForm.series.nameHelp')}
                placeholder={kind === 'podcast' ? t('teachingForm.series.podcastPlaceholder') : t('teachingForm.series.seriesPlaceholder')}
                withAsterisk
                size="md"
                maxLength={150}
                value={newSeries.title}
                onChange={(e) => setNew({ title: e.currentTarget.value })}
                data-autofocus
              />
              <Textarea
                label={t('teachingForm.series.presentation')}
                description={t('teachingForm.series.presentationHelp', { the: w.the })}
                autosize
                minRows={2}
                maxRows={5}
                size="md"
                maxLength={2000}
                value={newSeries.description}
                onChange={(e) => setNew({ description: e.currentTarget.value })}
              />
              <div>
                <Text className={editorClasses.label}>{t('teachingForm.series.cover')}</Text>
                <Text size="sm" c="dimmed" mb="xs">
                  {t('teachingForm.series.coverHelp')}
                </Text>
                <MediaUploader branchId={branchId} kind="IMAGE" mediaId={newSeries.coverId} onUploaded={(m) => setNew({ coverId: m.id })} compact />
              </div>
              <ContentLanguageField
                id="teaching-new-series-language"
                label={t('teachingForm.series.language')}
                description={t('teachingForm.series.languageHelp')}
                value={newSeries.language}
                onChange={(language) => setNew({ language })}
              />
              <Group justify="flex-end" gap="sm">
                <Button variant="default" size="md" onClick={() => onNewSeriesChange(emptyNewSeries())}>
                  {t('common.cancel')}
                </Button>
                <Button size="md" loading={create.isPending} disabled={newSeries.title.trim().length < 2} onClick={() => void createNow()}>
                  {w.create}
                </Button>
              </Group>
            </Stack>
          </Box>
        ) : (
          <UnstyledButton
            id={shown.length === 0 ? 'teaching-series' : undefined}
            className={classes.seriesCard}
            data-new
            onClick={() => {
              setNew({ open: true });
              if (seriesId) onSelect(null);
            }}
          >
            <span className={classes.cover} style={{ background: 'var(--app-accent-soft)', color: 'var(--app-accent-text)' }} aria-hidden>
              <IconPlus size={26} />
            </span>
            <Box>
              <Text fw={700}>{kind === 'podcast' ? t('teachingForm.series.createPodcast') : t('teachingForm.series.createSeries')}</Text>
              <Text size="sm" c="dimmed">
                {t('teachingForm.series.createHint')}
              </Text>
            </Box>
          </UnstyledButton>
        ))}
      {!isManager && ofType.length > 0 && (
        <Text size="sm" c="dimmed">
          {kind === 'podcast' ? t('teachingForm.series.askLeaderPodcast') : t('teachingForm.series.askLeaderSeries')}
        </Text>
      )}

      {selected && browsing && (
        <Button variant="subtle" style={{ alignSelf: 'flex-start' }} onClick={() => setBrowsing(false)}>
          {t('teachingForm.series.keep', { title: selected.title })}
        </Button>
      )}

      {error && (
        <Text id="teaching-series-error" size="sm" c="orange.8" role="alert">
          {error}
        </Text>
      )}
    </Stack>
  );
}
