import { Box, Button, Center, Paper, Select, SimpleGrid, Stack, Text, Textarea, TextInput, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '@/api/client';
import { useActiveCountries } from '@/api/hooks';
import type { Organization } from '@/api/types';
import { BrandLogo } from '@/components/BrandLogo';
import { notifyError, notifySuccess } from '@/utils/notify';

export function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const countries = useActiveCountries();
  const form = useForm({
    initialValues: { country: 'CI', name: '', description: '', mainBranchName: '', city: '', address: '' },
    validate: { name: (v) => (v.trim().length >= 2 ? null : 'Donnez un nom à votre ministère pour continuer (2 caractères au moins).') },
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
      notifySuccess('Ministère inscrit. Il sera vérifié par l’équipe Eclesify.');
      await queryClient.invalidateQueries({ queryKey: ['organizations'] });
      navigate(`/o/${org.id}`, { replace: true });
    },
    onError: notifyError,
  });

  return (
    <Box bg="gray.0" mih="100vh">
      <Center mih="100vh" p="md">
        <Stack w="100%" maw={620} gap="xl" align="center">
          <BrandLogo width={144} />
          <Paper withBorder shadow="sm" p="xl" radius="lg" w="100%">
            <form onSubmit={form.onSubmit((v) => create.mutate(v))}>
              <Stack>
                <Stack gap={2}>
                  <Title order={3}>Inscrire votre ministère</Title>
                  <Text size="sm" c="dimmed">
                    Votre église mère est créée automatiquement ; vous pourrez ajouter vos branches ensuite.
                  </Text>
                </Stack>
                <TextInput label="Nom du ministère" placeholder="Ministère de la Grâce" {...form.getInputProps('name')} />
                <Select
                  label="Pays"
                  data={(countries.data ?? []).map((c) => ({ value: c.iso2, label: `${c.flag ?? ''} ${c.name}`.trim() }))}
                  allowDeselect={false}
                  {...form.getInputProps('country')}
                />
                <Textarea label="Présentation (facultatif)" minRows={3} {...form.getInputProps('description')} />
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <TextInput label="Nom de l'église mère" placeholder="Église mère" {...form.getInputProps('mainBranchName')} />
                  <TextInput label="Ville" placeholder="Abidjan" {...form.getInputProps('city')} />
                </SimpleGrid>
                <TextInput label="Adresse (facultatif)" {...form.getInputProps('address')} />
                <Button type="submit" loading={create.isPending}>
                  Inscrire mon ministère
                </Button>
              </Stack>
            </form>
          </Paper>
        </Stack>
      </Center>
    </Box>
  );
}
