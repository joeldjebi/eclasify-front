import type { PushCampaignStatus, PushDeliveryStatus } from "@/api/push";

export const pushStatus: Record<
  PushCampaignStatus,
  { label: string; color: string }
> = {
  SCHEDULED: { label: "Programmée", color: "violet" },
  QUEUED: { label: "En file", color: "yellow" },
  SENDING: { label: "Envoi en cours", color: "blue" },
  DONE: { label: "Terminée", color: "green" },
  CANCELED: { label: "Annulée", color: "gray" },
};

export const deliveryStatus: Record<
  PushDeliveryStatus,
  { label: string; color: string }
> = {
  PENDING: { label: "En attente", color: "yellow" },
  SENDING: { label: "En cours", color: "blue" },
  SENT: { label: "Envoyé", color: "green" },
  FAILED: { label: "Échec", color: "red" },
};

export const TITLE_MAX = 65;
export const BODY_MAX = 240;
export const TEST_TIMEOUT_MS = 30_000;

export type LinkKind =
  | "none"
  | "home"
  | "teaching"
  | "series"
  | "church"
  | "live"
  | "prayers"
  | "prayerWall"
  | "custom";

export const LINK_OPTIONS: { value: LinkKind; label: string }[] = [
  { value: "none", label: "Aucun (ouvre l’app)" },
  { value: "home", label: "Accueil" },
  { value: "teaching", label: "Un enseignement" },
  { value: "series", label: "Une série" },
  { value: "church", label: "Une église / un ministère" },
  { value: "live", label: "Un live" },
  { value: "prayers", label: "Mes demandes de prière" },
  { value: "prayerWall", label: "Le mur de prière" },
  { value: "custom", label: "Route personnalisée (eclesify://app/…)" },
];

/** Construit la route d'ouverture de l'app (voir docs/push-notifications.md). */
export function buildRoute(kind: LinkKind, value: string): string | undefined {
  const v = value.trim();
  switch (kind) {
    case "home":
      return "eclesify://app/home";
    case "teaching":
      return v ? `eclesify://app/t/${v}` : undefined;
    case "series":
      return v ? `eclesify://app/series/${v}` : undefined;
    case "church":
      return v ? `eclesify://app/home/org/${v}` : undefined;
    case "live":
      return v ? `eclesify://app/live/${v}` : undefined;
    case "prayers":
      return "eclesify://app/prayers";
    case "prayerWall":
      return "eclesify://app/prayer-wall";
    case "custom":
      return v || undefined;
    default:
      return undefined;
  }
}

export const ROUTE_PATTERN =
  /^eclesify:\/\/app(\/[A-Za-z0-9._~-]+)*(\?[A-Za-z0-9=&._~%-]*)?$/;

/** Remplace {prenom} et {nom} (aperçu : valeurs d'exemple). */
export const sample = (text: string) =>
  text.replace(/\{prenom\}/gi, "Awa").replace(/\{nom\}/gi, "Koné");

export function describePushAudience(
  a: import("@/api/push").PushAudience,
  countryNames: Record<string, string> = {},
): string {
  if (a.mode === "auto")
    return a.type === "live"
      ? "Automatique · direct d’une église suivie"
      : "Automatique · publication d’une église ou d’un pasteur suivi";
  if (a.mode === "all") return "Tous les fidèles";
  if (a.mode === "users")
    return `${a.userIds?.length ?? 0} fidèle${(a.userIds?.length ?? 0) > 1 ? "s" : ""} choisi${(a.userIds?.length ?? 0) > 1 ? "s" : ""}`;
  const parts: string[] = [];
  if (a.countries?.length)
    parts.push(a.countries.map((c) => countryNames[c] ?? c).join(", "));
  if (a.cities?.length) parts.push(a.cities.join(", "));
  if (a.organizationIds?.length)
    parts.push(`${a.organizationIds.length} ministère(s)`);
  if (a.branchIds?.length) parts.push(`${a.branchIds.length} église(s)`);
  if (a.activity)
    parts.push(
      `${a.activity.state === "active" ? "Actifs" : "Inactifs"} depuis ${a.activity.days} j`,
    );
  if (a.platforms?.length)
    parts.push(
      a.platforms.map((p) => (p === "IOS" ? "iOS" : "Android")).join(" + "),
    );
  return parts.length ? parts.join(" · ") : "Tous les fidèles";
}
