import { ActionIcon, Badge, Button, Group, NumberInput, Stack, Switch, Text, TextInput, Tooltip } from '@mantine/core';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { useT } from '@/i18n';
import { type VariantRow, newVariantKey } from './variantRows';

/**
 * Variantes (nom + prix). Une variante déjà enregistrée peut être désactivée ou supprimée ; la
 * suppression est refusée par l'API si elle a déjà été commandée (désactiver à la place).
 */
export function VariantsEditor({
  rows,
  onChange,
  currency,
  disabled,
}: {
  rows: VariantRow[];
  onChange: (rows: VariantRow[]) => void;
  currency: string;
  disabled?: boolean;
}) {
  const { t } = useT();
  const patch = (key: string, p: Partial<VariantRow>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...p } : r)));
  return (
    <Stack gap="sm">
      {rows.map((r, i) => (
        <Group key={r.key} gap="sm" align="flex-end" wrap="wrap">
          <TextInput
            label={i === 0 ? t('shop.variants.name') : undefined}
            aria-label={t('shop.variants.name')}
            placeholder={t('shop.variants.namePlaceholder')}
            value={r.name}
            maxLength={80}
            onChange={(e) => patch(r.key, { name: e.currentTarget.value })}
            style={{ flex: '1 1 200px' }}
            disabled={disabled}
          />
          <NumberInput
            label={i === 0 ? t('shop.variants.price') : undefined}
            aria-label={t('shop.variants.price')}
            value={r.price}
            onChange={(v) => patch(r.key, { price: v })}
            min={0}
            max={100_000_000}
            decimalScale={2}
            thousandSeparator=" "
            suffix={` ${currency}`}
            w={170}
            disabled={disabled}
          />
          {r.id && (
            <Switch
              label={r.isActive ? t('shop.variants.active') : t('shop.variants.inactive')}
              checked={r.isActive}
              onChange={(e) => patch(r.key, { isActive: e.currentTarget.checked })}
              disabled={disabled}
              mb={8}
            />
          )}
          {!r.id && (
            <Badge variant="light" mb={8}>
              {t('shop.variants.new')}
            </Badge>
          )}
          {!disabled && (
            <Tooltip label={rows.length <= 1 ? t('shop.variants.atLeastOne') : t('shop.variants.remove')}>
              <ActionIcon
                variant="light"
                color="red"
                size="lg"
                mb={2}
                aria-label={t('shop.variants.remove')}
                disabled={rows.length <= 1}
                onClick={() => onChange(rows.filter((x) => x.key !== r.key))}
              >
                <IconTrash size={16} />
              </ActionIcon>
            </Tooltip>
          )}
        </Group>
      ))}
      {!disabled && (
        <Group>
          <Button
            variant="subtle"
            size="xs"
            leftSection={<IconPlus size={14} />}
            disabled={rows.length >= 30}
            onClick={() => onChange([...rows, { key: newVariantKey(), name: '', price: '', isActive: true }])}
          >
            {t('shop.variants.add')}
          </Button>
          <Text size="xs" c="dimmed">
            {t('shop.variants.help')}
          </Text>
        </Group>
      )}
    </Stack>
  );
}
