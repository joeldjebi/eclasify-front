import { useWindowEvent } from '@mantine/hooks';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/api/client';
import { friendlyError } from '@/api/errors';
import type { ContentLanguage, Media, MediaStatus, SeriesDraft, SeriesDraftPlan, SeriesType } from '@/api/types';
import { t } from '@/i18n';
import { formatNumber } from '@/utils/format';
import { defaultContentLanguage } from '@/utils/languages';
import { splitFileDate } from '../teaching-form/kinds';
import { naturalCompare, titleFromFileName } from './filename';
import { readLocalDuration } from './media';
import { isoToLocalInput, overrideToIso, plannedDates } from './schedule';

/** Envois simultanés au maximum (au-delà, les fichiers attendent leur tour). */
const MAX_PARALLEL = 2;
const MB = 1024 * 1024;
export const MAX_AUDIO_BYTES = 300 * MB;
export const MAX_VIDEO_BYTES = 1024 * MB;

export type UploadState = 'queued' | 'uploading' | 'done' | 'error';

export interface Episode {
  /** Repère local (stable pendant la saisie) */
  key: string;
  /** Enseignement brouillon côté serveur, une fois enregistré */
  id?: string;
  fileName: string;
  sizeBytes: number;
  kind: 'AUDIO' | 'VIDEO';
  durationSec: number | null;
  /** Numéro détecté dans le nom du fichier (rangement automatique) */
  number: number | null;
  /** Fichier local (absent à la reprise d'un brouillon : il est déjà envoyé) */
  file?: File;
  /** Lien d'écoute : fichier local (blob:) ou fichier déjà envoyé */
  previewUrl?: string;
  title: string;
  description: string;
  /** null : le prédicateur de la série */
  preacherId: string | null;
  /** null ou absent : la langue de la série */
  language?: ContentLanguage | null;
  /** Date particulière « AAAA-MM-JJTHH:mm » (heure du ministère) ; null : selon le calendrier */
  dateOverride: string | null;
  mediaId: string | null;
  mediaStatus?: MediaStatus;
  upload: { state: UploadState; percent: number; remainingSec?: number | null; error?: string };
}

export interface SeriesForm {
  choice: 'new' | 'existing';
  /** Série existante choisie, ou série créée pour cet envoi */
  seriesId: string | null;
  createdSeries: boolean;
  title: string;
  description: string;
  type: SeriesType;
  coverId: string | null;
  format: 'AUDIO' | 'VIDEO';
  branchId: string | null;
  preacherId: string | null;
  themeIds: string[];
  /** Langue de la série (nouvelle) et, par défaut, de ses épisodes */
  language: ContentLanguage;
}

export type SaveStatus = { state: 'idle' | 'saving' | 'saved' | 'error'; at: Date | null; error?: string };

/** Nouvelle série : la langue proposée est celle de l'interface (modifiable). */
const emptySeries = (): SeriesForm => ({
  choice: 'new',
  seriesId: null,
  createdSeries: false,
  title: '',
  description: '',
  type: 'SERIES',
  coverId: null,
  format: 'AUDIO',
  branchId: null,
  preacherId: null,
  themeIds: [],
  language: defaultContentLanguage(),
});

const DEFAULT_PLAN: SeriesDraftPlan = { mode: 'NOW', rhythm: 'WEEKLY', time: '08:00' };

const storageKey = (orgId: string) => `eclesify.seriesBatch.${orgId}`;

interface Stored {
  series: SeriesForm;
  plan: SeriesDraftPlan;
  step: number;
  manualOrder: boolean;
  episodes: Omit<Episode, 'file' | 'previewUrl'>[];
  savedAt: string;
}

/** Brouillon de saisie gardé dans le navigateur (sans les fichiers). */
export function readLocalDraft(orgId: string): Stored | null {
  try {
    const raw = localStorage.getItem(storageKey(orgId));
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch {
    return null;
  }
}
export const clearLocalDraft = (orgId: string) => localStorage.removeItem(storageKey(orgId));

/** Fichier au-delà de la taille permise : inutile de réessayer l'envoi. */
export const isTooBig = (e: Pick<Episode, 'kind' | 'sizeBytes'>) => e.sizeBytes > (e.kind === 'VIDEO' ? MAX_VIDEO_BYTES : MAX_AUDIO_BYTES);

let counter = 0;
const newKey = () => `ep${Date.now().toString(36)}${(counter++).toString(36)}`;

/** Titre envoyé au serveur : celui saisi, sinon celui du fichier, sinon « Épisode N ». */
export function safeTitle(e: Episode, index: number): string {
  if (e.title.trim().length >= 2) return e.title.trim().slice(0, 200);
  // Une date dans le nom (« 2026-12-13 culte… ») ne fait pas partie du titre
  const fromFile = titleFromFileName(splitFileDate(e.fileName).rest).title;
  return fromFile.length >= 2 ? fromFile.slice(0, 200) : t('seriesBatch.episodeN', { n: index + 1 });
}

/**
 * État de l'assistant « Une série / un podcast » : série, épisodes, envois en arrière-plan
 * (2 à la fois, réessai), enregistrement du brouillon sur le serveur (à la demande et à la fin
 * de chaque envoi, toujours dans l'ordre) et dans le navigateur.
 */
export function useSeriesBatch({ orgId, tz, userId }: { orgId: string; tz: string; userId: string | undefined }) {
  const [series, setSeries] = useState<SeriesForm>(emptySeries);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [plan, setPlan] = useState<SeriesDraftPlan>(DEFAULT_PLAN);
  const [step, setStep] = useState(0);
  const [manualOrder, setManualOrder] = useState(false);
  const [save, setSave] = useState<SaveStatus>({ state: 'idle', at: null });
  const [restored, setRestored] = useState<'none' | 'local' | 'server'>('none');
  const [lostFiles, setLostFiles] = useState<string[]>([]);

  // Dernier état connu, pour les envois et enregistrements asynchrones
  const latest = useRef({ series, episodes, plan });
  latest.current = { series, episodes, plan };

  const patchEpisode = useCallback((key: string, patch: Partial<Episode> | ((e: Episode) => Partial<Episode>)) => {
    setEpisodes((list) => list.map((e) => (e.key === key ? { ...e, ...(typeof patch === 'function' ? patch(e) : patch) } : e)));
  }, []);

  // ── Ajout de fichiers ───────────────────────

  const addFiles = useCallback(
    (files: File[]) => {
      const fresh: Episode[] = files.map((file) => {
        const { title, number } = titleFromFileName(splitFileDate(file.name).rest);
        const kind = file.type.startsWith('video/') ? 'VIDEO' : 'AUDIO';
        const tooBig = file.size > (kind === 'VIDEO' ? MAX_VIDEO_BYTES : MAX_AUDIO_BYTES);
        return {
          key: newKey(),
          fileName: file.name,
          sizeBytes: file.size,
          kind,
          durationSec: null,
          number,
          file,
          previewUrl: URL.createObjectURL(file),
          title,
          description: '',
          preacherId: null,
          dateOverride: null,
          mediaId: null,
          upload: tooBig
            ? {
                state: 'error',
                percent: 0,
                error: t('seriesBatch.tooBig', {
                  size: formatNumber(Math.round(file.size / MB)),
                  max: t(kind === 'VIDEO' ? 'seriesBatch.maxVideo' : 'seriesBatch.maxAudio'),
                }),
              }
            : { state: 'queued', percent: 0 },
        };
      });
      setEpisodes((list) => {
        const all = [...list, ...fresh];
        // Rangement automatique d'après les numéros des fichiers (tant que l'ordre n'a pas été changé à la main)
        if (manualOrder) return all;
        const sorted = [...fresh].sort((a, b) =>
          a.number !== null && b.number !== null ? a.number - b.number : a.number !== null ? -1 : b.number !== null ? 1 : naturalCompare(a.fileName, b.fileName),
        );
        const merged = [...list, ...sorted];
        return merged.every((e) => e.number !== null) ? [...merged].sort((a, b) => (a.number ?? 0) - (b.number ?? 0)) : merged;
      });
      // Durée lue localement, sans attendre l'envoi
      for (const e of fresh) {
        if (!e.file) continue;
        void readLocalDuration(e.file).then((d) => patchEpisode(e.key, (cur) => ({ durationSec: cur.durationSec ?? d })));
      }
    },
    [manualOrder, patchEpisode],
  );

  // ── Envois en arrière-plan (2 à la fois) ────

  const aborts = useRef(new Map<string, AbortController>());
  const starting = useRef(new Set<string>());
  const [uploadedTick, setUploadedTick] = useState(0);

  const startUpload = useCallback(
    (e: Episode, branchId: string) => {
      if (!e.file) return;
      starting.current.add(e.key);
      const controller = new AbortController();
      aborts.current.set(e.key, controller);
      patchEpisode(e.key, { upload: { state: 'uploading', percent: 0, remainingSec: null } });
      const form = new FormData();
      form.append('kind', e.kind);
      form.append('file', e.file);
      let lastPercent = -1;
      api
        .uploadWithProgress<Media>(
          `/branches/${branchId}/media`,
          form,
          (p) => {
            if (p.percent === lastPercent) return;
            lastPercent = p.percent;
            patchEpisode(e.key, { upload: { state: 'uploading', percent: p.percent, remainingSec: p.remainingSec } });
          },
          controller.signal,
        )
        .then(
          (m) => {
            patchEpisode(e.key, { mediaId: m.id, mediaStatus: m.status, upload: { state: 'done', percent: 100 } });
            setUploadedTick((n) => n + 1);
          },
          (err) => {
            if (controller.signal.aborted && !latest.current.episodes.some((x) => x.key === e.key)) return;
            patchEpisode(e.key, { upload: { state: 'error', percent: 0, error: friendlyError(err) } });
          },
        )
        .finally(() => {
          starting.current.delete(e.key);
          aborts.current.delete(e.key);
        });
    },
    [patchEpisode],
  );

  useEffect(() => {
    const branchId = series.branchId;
    if (!branchId || step < 1) return;
    const active = episodes.filter((e) => e.upload.state === 'uploading').length;
    const waiting = episodes.filter((e) => e.upload.state === 'queued' && e.file && !starting.current.has(e.key));
    waiting.slice(0, Math.max(0, MAX_PARALLEL - active)).forEach((e) => startUpload(e, branchId));
  }, [episodes, series.branchId, step, startUpload]);

  const retryUpload = (key: string) => patchEpisode(key, { upload: { state: 'queued', percent: 0 } });

  // Retour du réseau : les envois interrompus repartent tout seuls
  useWindowEvent('online', () => {
    setEpisodes((list) => list.map((e) => (e.upload.state === 'error' && e.file && !isTooBig(e) ? { ...e, upload: { state: 'queued', percent: 0 } } : e)));
  });

  const removeEpisode = (key: string) => {
    aborts.current.get(key)?.abort();
    setEpisodes((list) => {
      const e = list.find((x) => x.key === key);
      if (e?.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(e.previewUrl);
      return list.filter((x) => x.key !== key);
    });
  };

  const moveEpisode = (key: string, to: number) => {
    setManualOrder(true);
    setEpisodes((list) => {
      const from = list.findIndex((e) => e.key === key);
      if (from < 0 || to < 0 || to >= list.length || from === to) return list;
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  // ── Enregistrement sur le serveur ───────────

  const chain = useRef<Promise<unknown>>(Promise.resolve());
  /** Identifiants serveur connus, à jour dès la réponse (avant le rendu suivant) */
  const idsByKey = useRef(new Map<string, string>());

  /** Corps du PUT /series/:id/draft à partir de l'état le plus récent. */
  const draftBody = () => {
    const { series: s, episodes: eps, plan: p } = latest.current;
    const planned = plannedDates(p, eps.length, tz);
    return {
      plan: p,
      defaults: {
        format: s.format,
        ...(s.preacherId ? { preacherId: s.preacherId } : {}),
        themeIds: s.themeIds,
      },
      episodes: eps
        .map((e, i) => ({ e, i }))
        .filter(({ e }) => e.mediaId)
        .map(({ e, i }) => ({
          ...((e.id ?? idsByKey.current.get(e.key)) ? { id: e.id ?? idsByKey.current.get(e.key) } : {}),
          key: e.key,
          title: safeTitle(e, i),
          description: e.description.trim() || undefined,
          mediaId: e.mediaId,
          ...(e.preacherId ? { preacherId: e.preacherId } : {}),
          // Langue de l'épisode, sinon celle choisie pour la série
          language: e.language ?? s.language,
          scheduledAt: overrideToIso(e.dateOverride, tz) ?? planned[i],
        })),
    };
  };

  const runSave = async (seriesIdOverride?: string | null): Promise<SeriesDraft | null> => {
    const seriesId = seriesIdOverride ?? latest.current.series.seriesId;
    if (!seriesId) return null;
    setSave((s) => ({ ...s, state: 'saving' }));
    try {
      const draft = await api.put<SeriesDraft>(`/series/${seriesId}/draft`, draftBody());
      for (const x of draft.episodes) if (x.key) idsByKey.current.set(x.key, x.id);
      setEpisodes((list) =>
        list.map((e) => {
          const saved = draft.episodes.find((x) => (x.key && x.key === e.key) || x.id === e.id);
          return saved ? { ...e, id: saved.id, mediaStatus: saved.media?.status ?? e.mediaStatus } : e;
        }),
      );
      setSave({ state: 'saved', at: new Date() });
      return draft;
    } catch (err) {
      setSave((s) => ({ state: 'error', at: s.at, error: friendlyError(err) }));
      throw err;
    }
  };

  /** Enregistre le brouillon (les enregistrements passent l'un après l'autre, sans doublon). */
  const saveDraft = useCallback((seriesId?: string | null): Promise<SeriesDraft | null> => {
    const run = chain.current.then(
      () => runSave(seriesId),
      () => runSave(seriesId),
    );
    chain.current = run.catch(() => undefined);
    return run;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tz]);

  // Fin d'un envoi : l'épisode est enregistré en brouillon sans attendre « Suivant »
  useEffect(() => {
    if (!uploadedTick || !latest.current.series.seriesId) return;
    const timer = setTimeout(() => void saveDraft().catch(() => undefined), 600);
    return () => clearTimeout(timer);
  }, [uploadedTick, saveDraft]);

  // ── Brouillon dans le navigateur (sans les fichiers) ──

  useEffect(() => {
    if (restored === 'none' && !series.title && episodes.length === 0) return;
    const timer = setTimeout(() => {
      const stored: Stored = {
        series,
        plan,
        step,
        manualOrder,
        episodes: episodes.map((e) => {
          const { file: _file, previewUrl: _url, ...rest } = e;
          return rest;
        }),
        savedAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem(storageKey(orgId), JSON.stringify(stored));
      } catch {
        // stockage plein ou désactivé : l'enregistrement serveur suffit
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [series, plan, step, manualOrder, episodes, orgId, restored]);

  // ── Reprise ─────────────────────────────────

  /** Reprend un brouillon du serveur, complété par la saisie locale plus récente. */
  const restoreFromServer = (draft: SeriesDraft) => {
    const local = readLocalDraft(orgId);
    const sameSeries = local?.series.seriesId === draft.series.id ? local : null;
    setSeries({
      choice: draft.createdSeries ? 'new' : 'existing',
      seriesId: draft.series.id,
      createdSeries: draft.createdSeries,
      title: draft.series.title,
      description: draft.series.description ?? '',
      type: draft.series.type,
      coverId: draft.series.coverId,
      format: draft.defaults?.format ?? sameSeries?.series.format ?? 'AUDIO',
      branchId: draft.series.branchId,
      preacherId: draft.defaults?.preacherId ?? sameSeries?.series.preacherId ?? null,
      themeIds: draft.defaults?.themeIds ?? sameSeries?.series.themeIds ?? [],
      language: sameSeries?.series.language ?? draft.series.language ?? 'fr',
    });
    const seriesLanguage = sameSeries?.series.language ?? draft.series.language ?? 'fr';
    if (draft.plan) setPlan({ ...DEFAULT_PLAN, ...draft.plan });
    const planned = plannedDates({ ...DEFAULT_PLAN, ...draft.plan }, draft.episodes.length, tz);
    const fromServer: Episode[] = draft.episodes.map((x, i) => {
      const mine = sameSeries?.episodes.find((l) => l.id === x.id);
      const scheduled = x.scheduledAt && planned[i] !== x.scheduledAt ? isoToLocalInput(x.scheduledAt, tz) : null;
      return {
        key: mine?.key ?? newKey(),
        id: x.id,
        fileName: x.media?.originalName ?? t('seriesBatch.uploadedFile'),
        sizeBytes: x.media?.sizeBytes ?? 0,
        kind: x.media?.kind === 'VIDEO' ? 'VIDEO' : 'AUDIO',
        durationSec: x.media?.durationSec ?? mine?.durationSec ?? null,
        number: x.episodeNumber,
        previewUrl: x.media?.previewUrl,
        title: mine?.title ?? x.title,
        description: mine?.description ?? x.description ?? '',
        preacherId: mine ? mine.preacherId : x.preacherId === (draft.defaults?.preacherId ?? userId) ? null : x.preacherId,
        language: mine ? (mine.language ?? null) : x.language && x.language !== seriesLanguage ? x.language : null,
        dateOverride: mine?.dateOverride ?? scheduled,
        mediaId: x.mediaId,
        mediaStatus: x.media?.status,
        upload: { state: 'done', percent: 100 },
      };
    });
    // Fichiers envoyés mais pas encore enregistrés côté serveur : repris aussi
    const pendingLocal = (sameSeries?.episodes ?? []).filter((l) => !l.id && l.mediaId).map((l) => ({ ...l, upload: { state: 'done' as const, percent: 100 } }));
    setLostFiles((sameSeries?.episodes ?? []).filter((l) => !l.mediaId).map((l) => l.fileName));
    setEpisodes([...fromServer, ...pendingLocal]);
    setManualOrder(true);
    setStep(Math.min(3, Math.max(1, sameSeries?.step ?? 1)));
    setSave({ state: 'saved', at: new Date(draft.updatedAt) });
    setRestored('server');
  };

  /** Reprend une saisie locale qui n'a pas encore atteint le serveur (série pas encore créée). */
  const restoreFromLocal = (local: Stored) => {
    // Saisie enregistrée avant l'ajout de la langue : français par défaut
    setSeries({ ...local.series, language: local.series.language ?? 'fr' });
    setPlan(local.plan);
    setStep(0);
    setRestored('local');
  };

  const reset = () => {
    for (const c of aborts.current.values()) c.abort();
    for (const e of latest.current.episodes) if (e.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(e.previewUrl);
    clearLocalDraft(orgId);
    idsByKey.current.clear();
    setSeries(emptySeries());
    setEpisodes([]);
    setPlan(DEFAULT_PLAN);
    setStep(0);
    setManualOrder(false);
    setSave({ state: 'idle', at: null });
    setRestored('none');
    setLostFiles([]);
  };

  const uploading = episodes.filter((e) => e.upload.state === 'uploading' || e.upload.state === 'queued').length;

  return {
    series,
    setSeries,
    episodes,
    setEpisodes,
    patchEpisode,
    plan,
    setPlan,
    step,
    setStep,
    addFiles,
    removeEpisode,
    moveEpisode,
    retryUpload,
    saveDraft,
    save,
    uploading,
    restoreFromServer,
    restoreFromLocal,
    restored,
    lostFiles,
    dismissLostFiles: () => setLostFiles([]),
    reset,
  };
}

export type SeriesBatch = ReturnType<typeof useSeriesBatch>;
