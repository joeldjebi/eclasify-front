// Doublage humain des enseignements (console église). Chemins isolés ici.
import { useQuery } from "@tanstack/react-query";
import { api } from "./client";

export type DubLanguage = "fr" | "en";
export type DubStatus = "PROCESSING" | "READY" | "FAILED";

export interface DubTrack {
  language: DubLanguage;
  source: "HUMAN";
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
export const publishDub = (teachingId: string, language: DubLanguage) =>
  api.post<DubsState>(`${base(teachingId)}/${language}/publish`, {});
export const unpublishDub = (teachingId: string, language: DubLanguage) =>
  api.post<DubsState>(`${base(teachingId)}/${language}/unpublish`, {});
export const deleteDub = (teachingId: string, language: DubLanguage) =>
  api.delete<DubsState>(`${base(teachingId)}/${language}`);
