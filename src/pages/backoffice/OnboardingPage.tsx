import { Box, Button, Center, Paper, Select, SimpleGrid, Stack, Text, Textarea, TextInput, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '@/api/client';
import { useActiveCountries } from '@/api/hooks';
import type { Organization } from '@/api/types';
import { BrandLogo } from '@/components/BrandLogo';
import { useT } from '@/i18n';
import { LanguageSwitcher } from '@/i18n/LanguageSwitcher';
import { notifyError, notifySuccess } from '@/utils/notify';

export function OnboardingPage() {
  const navigate = useNavigate();
  const { t } = useT();
  const queryClient = useQueryClient();
  const countries = useActiveCountries();
  const form = useForm({
    initialValues: { country: 'CI', name: '', description: '', mainBranchName: '', city: '', address: '' },
    validate: { name: (v) => (v.trim().length >= 2 ? null : t('onboarding.nameRequired')) },
  });

  const create = useMutation({
    mutationFn: (v: typeof form.values) =>
      api.post<Organization>('/organizations', {
        country: v.country,
        name: v.name.trim(),
        description: v.description.trim() || undefined,
        mainBranchName: v.mainBranchName.trim() || undefined,
        city: v.city.trim() || undefined,
        address: v.address.trim() || undefined,
      }),
    onSuccess: async (org) => {
      notifySuccess(t('onboarding.created'));
      await queryClient.invalidateQueries({ queryKey: ['organizations'] });
      navigate(`/o/${org.id}`, { replace: true });
    },
    onError: notifyError,
  });

  return (
    <Box bg="gray.0" mih="100vh">
      <Center mih="100vh" p="md">
        <Stack w="100%" maw={620} gap="xl" align="center">
          <BrandLogo width={120} />
          <LanguageSwitcher />
          <Paper withBorder shadow="sm" p="xl" radius="lg" w="100%">
            <form onSubmit={form.onSubmit((v) => create.mutate(v))}>
              <Stack>
                <Stack gap={2}>
                  <Title order={3}>{t('onboarding.title')}</Title>
                  <Text size="sm" c="dimmed">
                    {t('onboarding.subtitle')}
                  </Text>
                </Stack>
                <TextInput label={t('onboarding.name')} placeholder={t('onboarding.namePlaceholder')} {...form.getInputProps('name')} />
                <Select
                  label={t('onboarding.country')}
                  data={(countries.data ?? []).map((c) => ({ value: c.iso2, label: `${c.flag ?? ''} ${c.name}`.trim() }))}
                  allowDeselect={false}
                  {...form.getInputProps('country')}
                />
                <Textarea label={t('onboarding.description')} minRows={3} {...form.getInputProps('description')} />
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <TextInput label={t('onboarding.mainBranchName')} placeholder={t('onboarding.mainBranchPlaceholder')} {...form.getInputProps('mainBranchName')} />
                  <TextInput label={t('onboarding.city')} placeholder="Abidjan" {...form.getInputProps('city')} />
                </SimpleGrid>
                <TextInput label={t('onboarding.address')} {...form.getInputProps('address')} />
                <Button type="submit" loading={create.isPending}>
                  {t('onboarding.submit')}
                </Button>
              </Stack>
            </form>
          </Paper>
        </Stack>
      </Center>
    </Box>
  );
}
