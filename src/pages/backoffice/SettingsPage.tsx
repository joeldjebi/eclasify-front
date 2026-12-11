import { Button, Card, Group, Radio, Stack, Switch, Text, Textarea, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Navigate } from 'react-router';
import { api } from '@/api/client';
import type { FinancialMode } from '@/api/types';
import { PageHeader } from '@/components/PageHeader';
import { useOrg } from '@/layouts/OrgContext';
import { financialModeLabels } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';

export function SettingsPage() {
  const { org } = useOrg();
  const queryClient = useQueryClient();
  const form = useForm({
    initialValues: {
      name: org.name,
      description: org.description ?? '',
      requireContentApproval: org.requireContentApproval,
      financialMode: org.financialMode,
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) =>
      api.patch(`/organizations/${org.id}`, { ...v, description: v.description.trim() || undefined }),
    onSuccess: async () => {
      notifySuccess('Paramètres enregistrés.');
      await queryClient.invalidateQueries({ queryKey: ['organizations'] });
    },
    onError: notifyError,
  });

  if (!org.isOrgAdmin) return <Navigate to={`/o/${org.id}`} replace />;

  return (
    <>
      <PageHeader title="Paramètres du ministère" />
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <Card withBorder radius="lg">
            <Stack>
              <TextInput label="Nom du ministère" {...form.getInputProps('name')} />
              <Textarea label="Présentation" minRows={3} {...form.getInputProps('description')} />
            </Stack>
          </Card>
          <Card withBorder radius="lg">
            <Switch
              label="Valider les enseignements des branches avant publication"
              description="Les enseignements publiés par les prédicateurs et responsables de branche attendront l’accord d’un administrateur."
              {...form.getInputProps('requireContentApproval', { type: 'checkbox' })}
            />
          </Card>
          <Card withBorder radius="lg">
            <Radio.Group label="Répartition des semences entre branches" {...form.getInputProps('financialMode')}>
              <Stack mt="xs" gap="xs">
                {(['DECENTRALIZED', 'CENTRALIZED', 'SHARED'] as FinancialMode[]).map((mode) => (
                  <Radio key={mode} value={mode} label={financialModeLabels[mode]} disabled={mode === 'SHARED'} />
                ))}
              </Stack>
            </Radio.Group>
            <Text size="xs" c="dimmed" mt="sm">
              Les semences seront disponibles avec l’intégration du paiement.
            </Text>
          </Card>
          <Group justify="flex-end">
            <Button type="submit" loading={save.isPending} disabled={!form.isDirty()}>
              Enregistrer
            </Button>
          </Group>
        </Stack>
      </form>
    </>
  );
}
