import { SegmentedControl, Stack, Text } from '@mantine/core';
import type { ContentLanguage } from '@/api/types';
import { CONTENT_LANGUAGE_OPTIONS } from '@/utils/languages';

/**
 * Langue d'un message ou d'une série : un petit choix Français / English. Les fidèles peuvent
 * filtrer le catalogue par langue ; le contenu lui-même n'est jamais traduit.
 */
export function ContentLanguageField({
  id,
  value,
  onChange,
  label = 'Langue du message',
  description = 'La langue dans laquelle il a été prêché.',
}: {
  id?: string;
  value: ContentLanguage;
  onChange: (value: ContentLanguage) => void;
  label?: string;
  description?: string;
}) {
  const labelId = id ? `${id}-label` : undefined;
  return (
    <Stack gap={6}>
      <div>
        <Text id={labelId} size="sm" fw={600}>
          {label}
        </Text>
        <Text size="xs" c="dimmed">
          {description}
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
