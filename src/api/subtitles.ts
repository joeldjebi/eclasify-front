// Sous-titres automatiques des enseignements (console église). Chemins isolés ici.
import { useQuery } from "@tanstack/react-query";
import { api } from "./client";

export type SubtitleLanguage = "fr" | "en";
export type SubtitleStatus =
  | "NONE"
  | "QUEUED"
  | "TRANSCRIBING"
  | "TRANSLATING"
  | "READY"
  | "FAILED";
export type SubtitleSource = "TRANSCRIPTION" | "TRANSLATION" | "EDITED";

export interface SubtitleTrack {
  language: SubtitleLanguage;
  source: SubtitleSource;
  published: boolean;
  cuesCount: number;
  updatedAt: string;
}

export interface SubtitlesState {
  enabled: boolean;
  status: SubtitleStatus;
  error: string | null;
  tracks: SubtitleTrack[];
}

export interface SubtitleCue {
  /** Secondes */
  start: number;
  end: number;
  text: string;
}

export interface SubtitleTrackDetail {
  language: SubtitleLanguage;
  source: SubtitleSource;
  published: boolean;
  cues: SubtitleCue[];
}

export const MAX_CUE_LENGTH = 200;

const base = (teachingId: string) => `/teachings/${teachingId}/subtitles`;

export const subtitlesKey = (teachingId: string) => ["teachings", teachingId, "subtitles"] as const;

export const isSubtitleBusy = (s: SubtitleStatus | undefined) =>
  s === "QUEUED" || s === "TRANSCRIBING" || s === "TRANSLATING";

/** Rafraîchissement léger (5 s) tant que la génération est en cours. */
export const useSubtitles = (teachingId: string) =>
  useQuery({
    queryKey: subtitlesKey(teachingId),
    queryFn: () => api.get<SubtitlesState>(base(teachingId)),
    refetchInterval: (q) => (isSubtitleBusy(q.state.data?.status) ? 5000 : false),
  });

export const useSubtitleTrack = (teachingId: string, language: SubtitleLanguage | null) =>
  useQuery({
    queryKey: [...subtitlesKey(teachingId), language],
    queryFn: () => api.get<SubtitleTrackDetail>(`${base(teachingId)}/${language}`),
    enabled: Boolean(language),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

export const saveSubtitleTrack = (teachingId: string, language: SubtitleLanguage, cues: SubtitleCue[]) =>
  api.put<SubtitleTrackDetail>(`${base(teachingId)}/${language}`, { cues });
export const publishSubtitleTrack = (teachingId: string, language: SubtitleLanguage) =>
  api.post(`${base(teachingId)}/${language}/publish`, {});
export const unpublishSubtitleTrack = (teachingId: string, language: SubtitleLanguage) =>
  api.post(`${base(teachingId)}/${language}/unpublish`, {});
export const generateSubtitles = (teachingId: string, force: boolean) =>
  api.post(`${base(teachingId)}/generate`, { force });
