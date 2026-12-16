import { Group, PinInput } from '@mantine/core';

/** Code à 6 cases : le collage d'un code complet remplit toutes les cases (compatible « code reçu par e-mail »). */
export function CodeInput({
  value,
  onChange,
  onComplete,
  disabled,
  length = 6,
}: {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  disabled?: boolean;
  length?: number;
}) {
  return (
    <Group justify="center">
      <PinInput
        length={length}
        type="number"
        inputMode="numeric"
        value={value}
        onChange={onChange}
        onComplete={onComplete}
        disabled={disabled}
        oneTimeCode
        autoFocus
        size="md"
        aria-label="Code"
      />
    </Group>
  );
}
