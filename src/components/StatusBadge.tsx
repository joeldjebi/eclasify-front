import { Badge } from '@mantine/core';

export function StatusBadge({ value }: { value: { label: string; color: string } }) {
  return (
    <Badge color={value.color} variant="light" radius="sm">
      {value.label}
    </Badge>
  );
}
