import { Button, Group, Stack, Text, TextInput, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { useT } from '@/i18n';
import { notifyError } from '@/utils/notify';

/** Dernière étape d'une inscription par code : prénom et nom, puis la session s'ouvre. */
export function NameStep({ onDone }: { onDone: () => void }) {
  const { completeProfile } = useAuth();
  const { t } = useT();
  const [loading, setLoading] = useState(false);
  const form = useForm({
    initialValues: { firstName: '', lastName: '' },
    validate: {
      firstName: (v) => (v.trim() ? null : t('auth.register.firstNameRequired')),
      lastName: (v) => (v.trim() ? null : t('auth.register.lastNameRequired')),
    },
  });
  return (
    <form
      onSubmit={form.onSubmit(async (values) => {
        setLoading(true);
        try {
          await completeProfile(values);
          onDone();
        } catch (error) {
          notifyError(error);
        } finally {
          setLoading(false);
        }
      })}
    >
      <Stack>
        <Stack gap={2}>
          <Title order={3}>{t('auth.code.nameTitle')}</Title>
          <Text size="sm" c="dimmed">
            {t('auth.code.nameSubtitle')}
          </Text>
        </Stack>
        <Group grow align="flex-start">
          <TextInput label={t('auth.register.firstName')} autoFocus autoComplete="given-name" {...form.getInputProps('firstName')} />
          <TextInput label={t('auth.register.lastName')} autoComplete="family-name" {...form.getInputProps('lastName')} />
        </Group>
        <Button type="submit" loading={loading}>
          {t('common.continue')}
        </Button>
      </Stack>
    </form>
  );
}
