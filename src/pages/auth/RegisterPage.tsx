import { Anchor, Button, Group, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/auth/AuthContext';
import { useT } from '@/i18n';
import { notifyError } from '@/utils/notify';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const { t } = useT();
  const [loading, setLoading] = useState(false);
  const form = useForm({
    initialValues: { firstName: '', lastName: '', email: '', password: '' },
    validate: {
      firstName: (v) => (v.trim() ? null : t('auth.register.firstNameRequired')),
      lastName: (v) => (v.trim() ? null : t('auth.register.lastNameRequired')),
      email: (v) => (/^\S+@\S+\.\S+$/.test(v) ? null : t('auth.register.emailInvalid')),
      password: (v) => (v.length >= 8 ? null : t('auth.register.passwordTooShort')),
    },
  });

  return (
    <form
      onSubmit={form.onSubmit(async (values) => {
        setLoading(true);
        try {
          await register(values);
          navigate('/onboarding', { replace: true });
        } catch (error) {
          notifyError(error);
        } finally {
          setLoading(false);
        }
      })}
    >
      <Stack>
        <Stack gap={2}>
          <Title order={3}>{t('auth.register.title')}</Title>
          <Text size="sm" c="dimmed">
            {t('auth.register.subtitle')}
          </Text>
        </Stack>
        <Group grow>
          <TextInput label={t('auth.register.firstName')} {...form.getInputProps('firstName')} />
          <TextInput label={t('auth.register.lastName')} {...form.getInputProps('lastName')} />
        </Group>
        <TextInput label={t('auth.email')} type="email" autoComplete="email" {...form.getInputProps('email')} />
        <PasswordInput label={t('auth.password')} autoComplete="new-password" {...form.getInputProps('password')} />
        <Button type="submit" loading={loading}>
          {t('auth.register.submit')}
        </Button>
        <Text size="sm" ta="center">
          {t('auth.register.alreadyRegistered')}{' '}
          <Anchor component={Link} to="/login">
            {t('auth.signIn')}
          </Anchor>
        </Text>
      </Stack>
    </form>
  );
}
