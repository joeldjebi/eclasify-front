import type { ComponentType } from 'react';

const RELOAD_KEY = 'eclesify:chunk-reload';

/**
 * Après un déploiement, un ancien onglet peut réclamer un fichier qui n'existe plus.
 * On recharge alors la page UNE seule fois (le drapeau évite toute boucle) ; il est
 * effacé dès qu'un chargement réussit.
 */
export function reloadOnceOnChunkError(): boolean {
  try {
    if (sessionStorage.getItem(RELOAD_KEY)) return false;
    sessionStorage.setItem(RELOAD_KEY, '1');
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/** Route paresseuse (export nommé) avec reprise propre si le fichier a disparu. */
export function lazyRoute<M extends Record<string, unknown>>(
  load: () => Promise<M>,
  name: keyof M & string,
) {
  return async () => {
    try {
      const mod = await load();
      try {
        sessionStorage.removeItem(RELOAD_KEY);
      } catch {
        /* stockage indisponible : sans importance */
      }
      return { Component: mod[name] as ComponentType };
    } catch (error) {
      // Rechargement lancé : on laisse la promesse en suspens jusqu'au changement de page
      if (reloadOnceOnChunkError()) return new Promise<never>(() => {});
      throw error;
    }
  };
}
