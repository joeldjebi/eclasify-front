import type { LinkRow } from "@/api/imports";
import { youtubeIdOf } from "../../../utils/youtube.ts";

/** Ligne refusée de la liste collée : numéro (à partir de 1) et motif (clé de traduction). */
export interface RowIssue {
  line: number;
  reason: "noTitle" | "badLink";
}

const URL_RE = /^https?:\/\/\S+$/i;

/** Découpe une ligne CSV (guillemets « "" » gérés) selon le séparateur donné. */
function splitCsv(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"' && cur.trim() === "") {
      quoted = true;
      cur = "";
    } else if (ch === sep) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

/** « 25/12/2026 », « 25-12-2026 » ou « 2026-12-25 » → « 2026-12-25 » ; sinon null. */
export function toIsoDate(raw: string): string | null {
  const s = raw.trim();
  let y: number, m: number, d: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  const fr = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (fr) [y, m, d] = [Number(fr[3]), Number(fr[2]), Number(fr[1])];
  else return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  )
    return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Titre de secours : nom du fichier sans extension (« culte-noel.mp3 » → « culte noel »). */
function titleFromUrl(url: string): string {
  try {
    const last = decodeURIComponent(
      new URL(url).pathname.split("/").filter(Boolean).pop() ?? "",
    );
    return last
      .replace(/\.[a-z0-9]{2,4}$/i, "")
      .replace(/[-_]+/g, " ")
      .trim();
  } catch {
    return "";
  }
}

/**
 * Liste collée depuis Excel (tabulations) ou un fichier CSV (« ; » ou « , ») : une ligne par
 * message. L'ordre des colonnes est libre : le lien est la cellule qui commence par http, la date
 * celle qui en a la forme, puis le titre et la description dans cet ordre. Les lignes sans lien
 * (en-têtes, lignes vides) sont ignorées ; un lien en double ne compte qu'une fois.
 */
export function parseLinkRows(text: string): {
  rows: LinkRow[];
  issues: RowIssue[];
} {
  const rows: LinkRow[] = [];
  const issues: RowIssue[] = [];
  const seen = new Set<string>();
  text.split(/\r?\n/).forEach((line, index) => {
    if (!line.trim()) return;
    const sep = line.includes("\t") ? "\t" : line.includes(";") ? ";" : ",";
    const cells = splitCsv(line, sep).filter((c) => c !== "");
    const urlCell = cells.find((c) => /^https?:\/\//i.test(c));
    if (!urlCell) return; // en-tête ou ligne sans lien
    if (!URL_RE.test(urlCell)) {
      issues.push({ line: index + 1, reason: "badLink" });
      return;
    }
    let date: string | undefined;
    const texts: string[] = [];
    for (const c of cells) {
      if (c === urlCell) continue;
      const iso = date ? null : toIsoDate(c);
      if (iso) date = iso;
      else texts.push(c);
    }
    // Vidéo YouTube sans titre : le serveur reprend celui de la vidéo
    const youtube = Boolean(youtubeIdOf(urlCell));
    const title = (texts[0] ?? (youtube ? "" : titleFromUrl(urlCell))).slice(
      0,
      200,
    );
    if (title.length < 2 && !youtube) {
      issues.push({ line: index + 1, reason: "noTitle" });
      return;
    }
    if (seen.has(urlCell)) return;
    seen.add(urlCell);
    rows.push({
      url: urlCell,
      ...(title.length >= 2 ? { title } : {}),
      ...(date ? { preachedOn: date } : {}),
      ...(texts[1]
        ? { description: texts.slice(1).join("\n").slice(0, 5000) }
        : {}),
    });
  });
  return { rows, issues };
}
