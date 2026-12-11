import { ThemeIcon } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';

/** Vignette carrée arrondie en tête de ligne. */
export function ItemIcon({ icon: IconCmp, color = 'blue' }: { icon: Icon; color?: string }) {
  return (
    <ThemeIcon size={46} radius={12} variant="light" color={color}>
      <IconCmp size={22} stroke={1.6} />
    </ThemeIcon>
  );
}
