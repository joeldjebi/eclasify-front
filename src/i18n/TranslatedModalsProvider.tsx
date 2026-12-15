import { ModalsProvider } from '@mantine/modals';
import type { ReactNode } from 'react';
import { useT } from '@/i18n';

/** Boutons des fenêtres de confirmation dans la langue de l'interface. */
export function TranslatedModalsProvider({ children }: { children: ReactNode }) {
  const { t } = useT();
  return <ModalsProvider labels={{ confirm: t('common.confirm'), cancel: t('common.cancel') }}>{children}</ModalsProvider>;
}
