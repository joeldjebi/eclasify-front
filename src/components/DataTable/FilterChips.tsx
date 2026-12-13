import { Chip, Group } from '@mantine/core';
import { formatNumber } from '@/utils/format';

/** Puces de filtre exclusives (ex : statut), avec effectifs facultatifs. */
export function FilterChips({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string; count?: number }[];
  label: string;
}) {
  return (
    <Chip.Group value={value} onChange={(v) => onChange(String(v))}>
      <Group gap={6} wrap="wrap" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <Chip key={o.value} value={o.value} variant="light" radius="xl" size="sm">
            {o.label}
            {o.count !== undefined ? ` · ${formatNumber(o.count)}` : ''}
          </Chip>
        ))}
      </Group>
    </Chip.Group>
  );
}
