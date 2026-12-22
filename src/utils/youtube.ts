/**
 * Liens YouTube : un enseignement peut être une vidéo YouTube, lue dans l'application avec le
 * lecteur officiel intégré (rien n'est téléchargé). Mêmes formes acceptées que l'API.
 */
const ID = /^[A-Za-z0-9_-]{11}$/;

/** Identifiant de la vidéo (watch, youtu.be, shorts, live, embed), sinon null. */
export function youtubeIdOf(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  let id: string | null = null;
  if (host === "youtu.be") id = parts[0] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (parts[0] === "watch") id = url.searchParams.get("v");
    else if (["shorts", "live", "embed", "v"].includes(parts[0] ?? ""))
      id = parts[1] ?? null;
  }
  return id && ID.test(id) ? id : null;
}

export const youtubeWatchUrl = (id: string) =>
  `https://www.youtube.com/watch?v=${id}`;
export const youtubeThumbnailUrl = (id: string) =>
  `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
/** Lecteur intégré sans cookies tant que la vidéo n'est pas lancée */
export const youtubeEmbedUrl = (id: string) =>
  `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
