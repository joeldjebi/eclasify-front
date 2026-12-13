/**
 * Espace servi selon le sous-domaine :
 * - sa.…  → console Super Admin uniquement ;
 * - pro.… → back-office des églises uniquement ;
 * - ailleurs (développement local) → les deux.
 * Forçable avec VITE_APP_AREA=admin|backoffice|all.
 */
export type AppArea = "admin" | "backoffice" | "all";

function detect(): AppArea {
  const forced = import.meta.env.VITE_APP_AREA as AppArea | undefined;
  if (forced === "admin" || forced === "backoffice" || forced === "all")
    return forced;
  const host = window.location.hostname;
  if (host.startsWith("sa.")) return "admin";
  if (host.startsWith("pro.")) return "backoffice";
  return "all";
}

export const appArea: AppArea = detect();
