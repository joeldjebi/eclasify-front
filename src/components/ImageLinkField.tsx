import { Button, Group, Image, Stack, TextInput } from '@mantine/core';
import { useState } from 'react';
import { useT } from '@/i18n';

const MAX_LENGTH = 1000;

/** Vrai pour une adresse https:// plausible (le serveur refait le contrôle complet). */
function isHttpsUrl(value: string): boolean {
  const v = value.trim();
  if (!v || v.length > MAX_LENGTH) return false;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && u.hostname.includes('.');
  } catch {
    return false;
  }
}

/** Champ « lien d'image » : saisie, aperçu avant validation, bouton de confirmation. */
export function ImageLinkField({
  labels,
  confirmLabel,
  loading,
  onConfirm,
  onCancel,
  duplicate,
}: {
  labels: { link: string; invalid: string; loadError: string; preview: string; duplicate?: string };
  confirmLabel: string;
  loading?: boolean;
  onConfirm: (url: string) => void;
  onCancel: () => void;
  duplicate?: (url: string) => boolean;
}) {
  const { t } = useT();
  const [value, setValue] = useState('');
  const [broken, setBroken] = useState(false);
  const url = value.trim();
  const valid = isHttpsUrl(url);
  const isDuplicate = valid && Boolean(duplicate?.(url));
  const error = value && !valid ? labels.invalid : isDuplicate ? labels.duplicate : broken && valid ? labels.loadError : null;

  return (
    <Stack gap="xs" maw={420}>
      <TextInput
        label={labels.link}
        placeholder="https://"
        value={value}
        error={error}
        maxLength={MAX_LENGTH}
        autoFocus
        onChange={(e) => {
          setValue(e.currentTarget.value);
          setBroken(false);
        }}
      />
      {valid && (
        <Image
          key={url}
          src={url}
          alt={labels.preview}
          w={120}
          h={120}
          radius="md"
          fit="cover"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
        />
      )}
      <Group gap="xs">
        <Button disabled={!valid || broken || isDuplicate} loading={loading} onClick={() => onConfirm(url)}>
          {confirmLabel}
        </Button>
        <Button variant="subtle" color="gray" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
      </Group>
    </Stack>
  );
}
