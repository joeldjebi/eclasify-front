import { api } from "./client";

/** Import d'enseignements existants : podcast (RSS) ou liste de liens. */
export type ImportKind = "RSS" | "LINKS";
export type ImportItemStatus =
  "PENDING" | "IMPORTING" | "DONE" | "FAILED" | "SKIPPED";

export interface ImportSource {
  id: string;
  kind: ImportKind;
  url: string | null;
  title: string | null;
  imageUrl: string | null;
  verified: boolean;
  /** Code à placer dans la description du podcast (null une fois vérifié) */
  verificationCode: string | null;
  autoSync: boolean;
  isActive: boolean;
  language: string;
  lastSyncAt: string | null;
  lastError: string | null;
  createdAt: string;
  counts: { pending: number; done: number; failed: number; skipped: number };
}

export interface FeedPreview {
  title: string;
  imageUrl: string | null;
  episodeCount: number;
  importableCount: number;
  episodes: { title: string; preachedOn: string | null; hasMedia: boolean }[];
}

export interface ImportItem {
  id: string;
  title: string;
  preachedOn: string | null;
  status: ImportItemStatus;
  error: string | null;
  teachingId: string | null;
  mediaUrl: string | null;
}

export interface LinkRow {
  url: string;
  /** Facultatif pour une vidéo YouTube : son titre est repris */
  title?: string;
  preachedOn?: string;
  description?: string;
}

export const importsApi = {
  list: (branchId: string) =>
    api.get<ImportSource[]>(`/branches/${branchId}/imports`),
  get: (id: string) =>
    api.get<ImportSource & { items: ImportItem[] }>(`/imports/${id}`),
  addFeed: (branchId: string, url: string, language: string) =>
    api.post<ImportSource & { preview: FeedPreview }>(
      `/branches/${branchId}/imports/feeds`,
      { url, language },
      { timeoutMs: 60_000 },
    ),
  verify: (id: string) =>
    api.post<ImportSource>(`/imports/${id}/verify`, undefined, {
      timeoutMs: 60_000,
    }),
  addLinks: (
    branchId: string,
    items: LinkRow[],
    language: string,
    title?: string,
  ) =>
    api.post<ImportSource>(`/branches/${branchId}/imports/links`, {
      items,
      attest: true,
      language,
      title,
    }),
  update: (id: string, body: { autoSync?: boolean; isActive?: boolean }) =>
    api.patch<ImportSource>(`/imports/${id}`, body),
  retry: (id: string) => api.post<ImportSource>(`/imports/${id}/retry`),
  remove: (id: string) => api.delete<{ deleted: boolean }>(`/imports/${id}`),
};
