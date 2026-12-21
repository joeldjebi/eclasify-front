// Doublage des enseignements (console église) : voix enregistrée ou voix de synthèse. Chemins isolés ici.
import { useQuery } from "@tanstack/react-query";
import { api } from "./client";

export type DubLanguage = "fr" | "en";
export type DubStatus = "PROCESSING" | "READY" | "FAILED";
export type AiVoice = "male" | "female";

export interface DubTrack {
  language: DubLanguage;
  /** HUMAN : voix enregistrée par l'église ; AI : voix de synthèse (doublage automatique) */
  source: "HUMAN" | "AI";
  /** Doublage automatique : voix choisie */
  voice: AiVoice | null;
  /** Doublage automatique : les sous-titres ont changé depuis (relancer pour entendre la correction) */
  outdated: boolean;
  /** Doublage automatique : part de phrases accélérées (0 à 1) */
  fastShare: number | null;
  status: DubStatus;
  error: string | null;
  published: boolean;
  durationSec: number | null;
  offsetMs: number;
  previewUrl: string | null;
  updatedAt: string;
}

export interface DubsState {
  enabled: boolean;
  originalLanguage: DubLanguage;
  mediaDurationSec: number | null;
  /** Doublage automatique : la voix lit les sous-titres de `language` */
  /** autoPublish : publié dès qu'il est prêt (sinon l'église l'écoute puis le publie) */
  auto: { enabled: boolean; autoPublish?: boolean; voices: AiVoice[]; language: DubLanguage; subtitlesReady: boolean };
  tracks: DubTrack[];
}

export const MAX_OFFSET_SEC = 30;

const base = (teachingId: string) => `/teachings/${teachingId}/dubs`;

export const dubsKey = (teachingId: string) => ["teachings", teachingId, "dubs"] as const;

export const isDubBusy = (s: DubsState | undefined) => Boolean(s?.tracks.some((x) => x.status === "PROCESSING"));

/** Tolérance de durée : le plus grand de 3 % ou 5 s (même règle que l'API). */
export const durationTolerance = (mediaSec: number) => Math.max(mediaSec * 0.03, 5);

/** Rafraîchissement léger (5 s) tant qu'une piste est en traitement. */
export const useDubs = (teachingId: string) =>
  useQuery({
    queryKey: dubsKey(teachingId),
    queryFn: () => api.get<DubsState>(base(teachingId)),
    refetchInterval: (q) => (isDubBusy(q.state.data) ? 5000 : false),
  });

export const attachDub = (teachingId: string, language: DubLanguage, mediaId: string, offsetMs?: number) =>
  api.put<DubsState>(`${base(teachingId)}/${language}`, { mediaId, ...(offsetMs === undefined ? {} : { offsetMs }) });
export const setDubOffset = (teachingId: string, language: DubLanguage, offsetMs: number) =>
  api.patch<DubsState>(`${base(teachingId)}/${language}`, { offsetMs });
export const publishDub = (teachingId: string, language: DubLanguage, listened = false) =>
  api.post<DubsState>(`${base(teachingId)}/${language}/publish`, listened ? { listened: true } : {});
export const startAutoDub = (teachingId: string, language: DubLanguage, voice: AiVoice) =>
  api.post<DubsState>(`${base(teachingId)}/${language}/auto`, { voice });
export const unpublishDub = (teachingId: string, language: DubLanguage) =>
  api.post<DubsState>(`${base(teachingId)}/${language}/unpublish`, {});
export const deleteDub = (teachingId: string, language: DubLanguage) =>
  api.delete<DubsState>(`${base(teachingId)}/${language}`);
