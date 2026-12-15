import { SegmentedControl, Stack, Text } from '@mantine/core';
import type { ContentLanguage } from '@/api/types';
import { useT } from '@/i18n';
import { CONTENT_LANGUAGE_OPTIONS } from '@/utils/languages';

/**
 * Langue d'un message ou d'une série : un petit choix Français / English. Les fidèles peuvent
 * filtrer le catalogue par langue ; le contenu lui-même n'est jamais traduit. C'est la langue du
 * contenu, pas celle de l'interface.
 */
export function ContentLanguageField({
  id,
  value,
  onChange,
  label,
  description,
}: {
  id?: string;
  value: ContentLanguage;
  onChange: (value: ContentLanguage) => void;
  label?: string;
  description?: string;
}) {
  const { t } = useT();
  const labelId = id ? `${id}-label` : undefined;
  return (
    <Stack gap={6}>
      <div>
        <Text id={labelId} size="sm" fw={600}>
          {label ?? t('contentLanguage.label')}
        </Text>
        <Text size="xs" c="dimmed">
          {description ?? t('contentLanguage.description')}
        </Text>
      </div>
      <SegmentedControl
        id={id}
        aria-labelledby={labelId}
        data={CONTENT_LANGUAGE_OPTIONS}
        value={value}
        onChange={(v) => onChange(v as ContentLanguage)}
        size="sm"
        w="fit-content"
      />
    </Stack>
  );
}
