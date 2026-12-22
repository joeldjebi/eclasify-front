import { Group, Select, TextInput } from '@mantine/core';
import { useActiveCountries } from '@/api/hooks';
import { useT } from '@/i18n';

/** Pays + numéro national ; le pays donne l'indicatif et la longueur attendue. */
export function PhoneInput({
  country,
  phone,
  onCountryChange,
  onPhoneChange,
  error,
  label,
}: {
  country: string;
  phone: string;
  onCountryChange: (iso2: string) => void;
  onPhoneChange: (phone: string) => void;
  error?: string;
  label?: string;
}) {
  const { t } = useT();
  const countries = useActiveCountries();
  const current = countries.data?.find((c) => c.iso2 === country);
  return (
    <Group align="flex-start" gap="xs" wrap="nowrap">
      <Select
        label={t('auth.phone.country')}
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
        label={label ?? t('auth.phone.label')}
        style={{ flex: 1 }}
        placeholder={
          current?.iso2 === 'FR'
            ? '06 12 34 56 78'
            : current
              ? '0'.repeat(current.phoneLength).replace(/(\d{2})(?=\d)/g, '$1 ')
              : ''
        }
        description={current ? t('auth.phone.digits', { count: current.phoneLength }) : undefined}
        value={phone}
        onChange={(e) => onPhoneChange(e.currentTarget.value)}
        error={error}
        inputMode="tel"
        autoComplete="tel"
      />
    </Group>
  );
}
