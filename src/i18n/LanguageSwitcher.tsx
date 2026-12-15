import { SegmentedControl, type SegmentedControlProps } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { isConsoleArea, isLanguage, setLanguage, takePendingLanguage, useT } from '@/i18n';
import { saveAccountLanguage } from './account';

/**
 * Choix FR / EN de la langue de l'interface (écran de connexion, barre du haut du back-office).
 * Le changement est immédiat ; connecté, il est aussi enregistré sur le compte.
 * Absent de la console Super Admin, qui reste en français.
 */
export function LanguageSwitcher({ size = 'xs', ...props }: Omit<SegmentedControlProps, 'data' | 'value' | 'onChange'>) {
  const { t, lang } = useT();
  const queryClient = useQueryClient();
  if (isConsoleArea) return null;
  return (
    <SegmentedControl
      size={size}
      radius="xl"
      aria-label={t('language.label')}
      value={lang}
      onChange={(value) => {
        if (!isLanguage(value)) return;
        setLanguage(value);
        if (queryClient.getQueryData(['me'])) {
          takePendingLanguage();
          void saveAccountLanguage(queryClient, value);
        }
      }}
      data={[
        { value: 'fr', label: <span title={t('language.fr')}>{t('language.short.fr')}</span> },
        { value: 'en', label: <span title={t('language.en')}>{t('language.short.en')}</span> },
      ]}
      {...props}
    />
  );
}

