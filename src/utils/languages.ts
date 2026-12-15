import type { ContentLanguage } from '@/api/types';

/** Langues proposées pour un message ou une série (l'interface du back-office reste en français). */
export const CONTENT_LANGUAGE_OPTIONS: { value: ContentLanguage; label: string }[] = [
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
];

export const DEFAULT_CONTENT_LANGUAGE: ContentLanguage = 'fr';

/** « Français », « English » (français si la langue est inconnue). */
export function languageLabel(language: string | null | undefined): string {
  return CONTENT_LANGUAGE_OPTIONS.find((o) => o.value === language)?.label ?? 'Français';
}
