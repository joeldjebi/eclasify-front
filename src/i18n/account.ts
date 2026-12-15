import type { QueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import type { Me } from '@/api/types';

/** Enregistre la langue sur le compte connecté (sans bloquer l'interface). */
export function saveAccountLanguage(queryClient: QueryClient, locale: string) {
  queryClient.setQueryData<Me>(['me'], (me) => (me ? { ...me, locale } : me));
  return api.patch('/auth/me', { locale }).catch((error: unknown) => {
    // Le choix reste valable sur cet appareil ; il sera réessayé au prochain changement.
    console.warn('[i18n] langue non enregistrée sur le compte', error);
  });
}
