import type { ContentLanguage } from '@/api/types';
import { getLanguage } from '@/i18n';

/**
 * Langues proposées pour un message ou une série (langue du contenu, pas de l'interface) :
 * chaque langue est écrite dans sa propre langue.
 */
export const CONTENT_LANGUAGE_OPTIONS: { value: ContentLanguage; label: string }[] = [
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
];

/**
 * Langue proposée par défaut pour un nouveau message ou une nouvelle série : celle de
 * l'interface (une église qui travaille en anglais prêche le plus souvent en anglais).
 * Toujours modifiable.
 */
export const defaultContentLanguage = (): ContentLanguage => getLanguage();

/** « Français », « English » (français si la langue est inconnue). */
export function languageLabel(language: string | null | undefined): string {
  return CONTENT_LANGUAGE_OPTIONS.find((o) => o.value === language)?.label ?? 'Français';
}
