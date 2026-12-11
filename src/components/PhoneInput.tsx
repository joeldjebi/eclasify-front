import { Group, Select, TextInput } from '@mantine/core';
import { useActiveCountries } from '@/api/hooks';

/** Pays + numéro national ; le pays donne l'indicatif et la longueur attendue. */
export function PhoneInput({
  country,
  phone,
  onCountryChange,
  onPhoneChange,
  error,
  label = 'Numéro de téléphone',
}: {
  country: string;
  phone: string;
  onCountryChange: (iso2: string) => void;
  onPhoneChange: (phone: string) => void;
  error?: string;
  label?: string;
}) {
  const countries = useActiveCountries();
  const current = countries.data?.find((c) => c.iso2 === country);
  return (
    <Group align="flex-start" gap="xs" wrap="nowrap">
      <Select
        label="Pays"
        w={130}
        data={(countries.data ?? []).map((c) => ({
          value: c.iso2,
          label: `${c.flag ?? ''} ${c.phoneCode}`.trim(),
        }))}
        value={country}
        onChange={(v) => v && onCountryChange(v)}
        allowDeselect={false}
      />
      <TextInput
        label={label}
        style={{ flex: 1 }}
        placeholder={current ? '0'.repeat(current.phoneLength).replace(/(\d{2})(?=\d)/g, '$1 ') : ''}
        description={current ? `${current.phoneLength} chiffres` : undefined}
        value={phone}
        onChange={(e) => onPhoneChange(e.currentTarget.value)}
        error={error}
        inputMode="tel"
        autoComplete="tel"
      />
    </Group>
  );
}
