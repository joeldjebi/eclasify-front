import { Anchor, Button, Card, Group, Radio, Stack, Switch, Text, Textarea, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Navigate } from 'react-router';
import { api } from '@/api/client';
import type { FinancialMode } from '@/api/types';
import { PageHeader } from '@/components/PageHeader';
import { useOrg } from '@/layouts/OrgContext';
import { ACRONYM_PATTERN, normalizeAcronym, suggestAcronym } from '@/utils/acronym';
import { financialModeLabels } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';
import { OrganizationLogoCard } from './OrganizationLogoCard';

export function SettingsPage() {
  const { org } = useOrg();
  const queryClient = useQueryClient();
  const form = useForm({
    initialValues: {
      name: org.name,
      acronym: org.acronym ?? '',
      description: org.description ?? '',
      requireContentApproval: org.requireContentApproval,
      financialMode: org.financialMode,
    },
    validate: {
      acronym: (v) =>
        !v || ACRONYM_PATTERN.test(v) ? null : '12 caractères maximum : lettres, chiffres, points ou tirets.',
    },
  });
  const suggestion = suggestAcronym(form.values.name);
  const save = useMutation({
    mutationFn: (v: typeof form.values) =>
      api.patch(`/organizations/${org.id}`, {
        ...v,
        acronym: v.acronym || null,
        description: v.description.trim() || undefined,
      }),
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
      <OrganizationLogoCard org={org} />
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack mt="md">
          <Card withBorder radius="lg">
            <Stack>
              <Group align="flex-start" grow preventGrowOverflow={false} wrap="wrap">
                <TextInput label="Nom du ministère" style={{ flex: '3 1 260px' }} {...form.getInputProps('name')} />
                <TextInput
                  label="Sigle"
                  placeholder={suggestion || 'Ex : MPV'}
                  maxLength={12}
                  style={{ flex: '1 1 140px' }}
                  description={
                    suggestion && suggestion !== form.values.acronym ? (
                      <>
                        Suggestion :{' '}
                        <Anchor component="button" type="button" size="xs" onClick={() => form.setFieldValue('acronym', suggestion)}>
                          {suggestion}
                        </Anchor>
                      </>
                    ) : (
                      'Affiché quand le nom est trop long'
                    )
                  }
                  {...form.getInputProps('acronym')}
                  onChange={(e) => form.setFieldValue('acronym', normalizeAcronym(e.currentTarget.value))}
                />
              </Group>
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
