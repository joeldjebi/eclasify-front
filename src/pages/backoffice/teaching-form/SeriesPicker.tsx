import { Alert, Badge, Box, Button, Group, NumberInput, Skeleton, Stack, Text, Textarea, TextInput, UnstyledButton } from '@mantine/core';
import { IconCheck, IconInfoCircle, IconPlus, IconSearch } from '@tabler/icons-react';
import { useState } from 'react';
import type { Series } from '@/api/types';
import { ContentLanguageField } from '@/components/ContentLanguageField';
import { MediaUploader } from '@/components/MediaUploader';
import { coverBackground } from '@/utils/covers';
import { formatShortDate } from '@/utils/format';
import editorClasses from '../teaching-editor/editor.module.css';
import classes from './form.module.css';
import { kindToSeriesType, kindWords, type TeachingKind } from './kinds';
import { EMPTY_NEW_SERIES, type NewSeriesDraft, useCreateSeries } from './newSeries';

const episodes = (n: number) => (n === 0 ? 'aucun épisode' : n === 1 ? '1 épisode' : `${n} épisodes`);

/** Petite pochette carrée (image de la série, sinon couleur générée avec l'initiale). */
export function SeriesCover({ series, size = 56 }: { series: Pick<Series, 'id' | 'title' | 'coverUrl'>; size?: number }) {
  return (
    <span className={classes.cover} style={{ width: size, height: size, background: coverBackground(series.id) }} aria-hidden>
      {series.coverUrl ? <img src={series.coverUrl} alt="" /> : <Text fw={700} c="white">{series.title.charAt(0).toLocaleUpperCase('fr')}</Text>}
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
  const w = kindWords(kind);
  const type = kindToSeriesType(kind);
  const [search, setSearch] = useState('');
  const [browsing, setBrowsing] = useState(false);
  const create = useCreateSeries(branchId);
  const ofType = seriesList.filter((s) => s.type === type);
  const otherCount = seriesList.length - ofType.length;
  const words = search.trim().toLocaleLowerCase('fr').split(/\s+/).filter(Boolean);
  const shown = ofType.filter((s) => words.every((x) => `${s.title} ${s.description ?? ''}`.toLocaleLowerCase('fr').includes(x)));
  const selected = seriesList.find((s) => s.id === seriesId) ?? null;
  const setNew = (patch: Partial<NewSeriesDraft>) => onNewSeriesChange({ ...newSeries, ...patch });

  const createNow = async () => {
    if (newSeries.title.trim().length < 2) return;
    const s = await create.mutateAsync({ kind, draft: newSeries }).catch(() => null);
    if (!s) return;
    onSelect(s);
    onEpisodeChange(1);
    onNewSeriesChange(EMPTY_NEW_SERIES);
  };

  if (loading) {
    return (
      <Stack gap="sm" aria-busy="true" aria-label="Chargement des séries">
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
              {last ? ` · dernier : ${last.episodeNumber ? `n° ${last.episodeNumber} ` : ''}« ${last.title} »` : ''}
            </Text>
          </Box>
          <Button variant="subtle" onClick={() => setBrowsing(true)}>
            Changer
          </Button>
        </div>
        <Group align="flex-end" gap="md" wrap="wrap">
          <NumberInput
            id="teaching-episode"
            label="Numéro de l’épisode"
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
              ? `Changez ce numéro seulement si cet épisode se place ailleurs dans ${w.the}.`
              : episodeNumber === proposed
              ? `Proposé automatiquement : ce sera l’épisode qui suit ${last ? `« ${last.title} »` : 'les précédents'}.`
              : `Numéro proposé : ${proposed}. Changez-le seulement si cet épisode se place ailleurs dans ${w.the}.`}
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
          aria-label={`Rechercher ${w.a}`}
          placeholder={`Rechercher ${w.a} par son nom`}
          leftSection={<IconSearch size={18} />}
          size="md"
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />
      )}

      {ofType.length === 0 && !newSeries.open && (
        <Alert color="blue" radius="lg" icon={<IconInfoCircle size={20} />}>
          {kind === 'podcast' ? 'Cette branche n’a pas encore de podcast.' : 'Cette branche n’a pas encore de série.'}{' '}
          {isManager ? `Créez-${kind === 'podcast' ? 'le' : 'la'} ci-dessous en quelques secondes.` : `Demandez à un responsable de ${kind === 'podcast' ? 'le' : 'la'} créer, ou choisissez « Un message seul ».`}
          {otherCount > 0 ? ` (Vous avez ${otherCount} ${kind === 'podcast' ? 'série(s)' : 'podcast(s)'} : changez de réponse ci-dessus si besoin.)` : ''}
        </Alert>
      )}

      {shown.length > 0 && (
        <Stack gap="xs" role="radiogroup" aria-label={`Choisissez ${w.the}`} aria-describedby={error ? 'teaching-series-error' : undefined}>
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
                  if (newSeries.open) onNewSeriesChange(EMPTY_NEW_SERIES);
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
                        en préparation
                      </Badge>
                    )}
                  </Group>
                  <Text size="sm" c="dimmed" lineClamp={1}>
                    {episodes(n)}
                    {last
                      ? ` · dernier : ${last.episodeNumber ? `n° ${last.episodeNumber} ` : ''}« ${last.title} »${last.publishedAt ? `, ${formatShortDate(last.publishedAt)}` : ''}`
                      : ''}
                  </Text>
                </Box>
                <Text size="sm" fw={600} c="var(--app-accent-text)" style={{ flexShrink: 0 }} visibleFrom="xs">
                  Épisode {s.nextEpisodeNumber ?? n + 1}
                </Text>
              </UnstyledButton>
            );
          })}
        </Stack>
      )}
      {search && shown.length === 0 && ofType.length > 0 && (
        <Text size="sm" c="dimmed">
          Aucun nom ne correspond à « {search} ».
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
                description="Le nom que les fidèles verront dans l’application."
                placeholder={kind === 'podcast' ? 'Ex. : Grâce du matin' : 'Ex. : La foi en 5 étapes'}
                withAsterisk
                size="md"
                maxLength={150}
                value={newSeries.title}
                onChange={(e) => setNew({ title: e.currentTarget.value })}
                data-autofocus
              />
              <Textarea
                label="Présentation"
                description={`Facultatif. En une ou deux phrases, de quoi parle ${w.the} ?`}
                autosize
                minRows={2}
                maxRows={5}
                size="md"
                maxLength={2000}
                value={newSeries.description}
                onChange={(e) => setNew({ description: e.currentTarget.value })}
              />
              <div>
                <Text className={editorClasses.label}>Pochette</Text>
                <Text size="sm" c="dimmed" mb="xs">
                  Facultatif. Une image carrée, reprise par les épisodes qui n’ont pas la leur.
                </Text>
                <MediaUploader branchId={branchId} kind="IMAGE" mediaId={newSeries.coverId} onUploaded={(m) => setNew({ coverId: m.id })} compact />
              </div>
              <ContentLanguageField
                id="teaching-new-series-language"
                label="Langue"
                description="Proposée par défaut pour chaque épisode."
                value={newSeries.language}
                onChange={(language) => setNew({ language })}
              />
              <Group justify="flex-end" gap="sm">
                <Button variant="default" size="md" onClick={() => onNewSeriesChange(EMPTY_NEW_SERIES)}>
                  Annuler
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
              <Text fw={700}>{kind === 'podcast' ? 'Créer un nouveau podcast' : 'Créer une nouvelle série'}</Text>
              <Text size="sm" c="dimmed">
                Nom, présentation et pochette, sans quitter cette page.
              </Text>
            </Box>
          </UnstyledButton>
        ))}
      {!isManager && ofType.length > 0 && (
        <Text size="sm" c="dimmed">
          {kind === 'podcast' ? 'Pour créer un nouveau podcast' : 'Pour créer une nouvelle série'}, demandez à un responsable de votre branche.
        </Text>
      )}

      {selected && browsing && (
        <Button variant="subtle" style={{ alignSelf: 'flex-start' }} onClick={() => setBrowsing(false)}>
          Garder « {selected.title} »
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
