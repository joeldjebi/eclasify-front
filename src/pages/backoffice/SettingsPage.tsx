import { Anchor, Button, Card, Group, Radio, Stack, Switch, Text, Textarea, TextInput, Title } from '@mantine/core';
import { IconAt } from '@tabler/icons-react';
import { useForm } from '@mantine/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Navigate } from 'react-router';
import { api } from '@/api/client';
import type { FinancialMode } from '@/api/types';
import { PageHeader } from '@/components/PageHeader';
import { useOrg } from '@/layouts/OrgContext';
import { ACRONYM_PATTERN, normalizeAcronym, suggestAcronym } from '@/utils/acronym';
import { financialModeLabels } from '@/utils/labels';
import { normalizeTiktokUsername, TIKTOK_USERNAME_PATTERN } from '@/utils/lives';
import { PlatformIcon } from '@/components/Live';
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
      youtubeChannelUrl: org.youtubeChannelUrl ?? '',
      facebookPageUrl: org.facebookPageUrl ?? '',
      tiktokUsername: org.tiktokUsername ?? '',
    },
    validate: {
      youtubeChannelUrl: (v) =>
        channelLinkError(v, /(^|\.)(youtube\.com|youtu\.be)$/i, 'YouTube', 'https://www.youtube.com/@monEglise'),
      facebookPageUrl: (v) =>
        channelLinkError(v, /(^|\.)(facebook\.com|fb\.com|fb\.me)$/i, 'Facebook', 'https://www.facebook.com/monEglise'),
      tiktokUsername: (v) =>
        !v.trim() || TIKTOK_USERNAME_PATTERN.test(normalizeTiktokUsername(v))
          ? null
          : 'Saisissez seulement votre nom d’utilisateur TikTok (lettres, chiffres, points ou tirets bas), par exemple monEglise.',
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
        // Chaînes de diffusion : null retire le lien
        youtubeChannelUrl: withHttps(v.youtubeChannelUrl) || null,
        facebookPageUrl: withHttps(v.facebookPageUrl) || null,
        tiktokUsername: normalizeTiktokUsername(v.tiktokUsername) || null,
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
            <Stack>
              <div>
                <Title order={4}>Chaînes de diffusion</Title>
                <Text size="sm" c="dimmed">
                  Les comptes où vous diffusez vos lives. Ils s’affichent sur la page de votre ministère dans l’application. Laissez vide ce que vous n’utilisez pas.
                </Text>
              </div>
              <TextInput
                label="Chaîne YouTube"
                placeholder="https://www.youtube.com/@monEglise"
                leftSection={<PlatformIcon platform="YOUTUBE" size={20} />}
                {...form.getInputProps('youtubeChannelUrl')}
              />
              <TextInput
                label="Page Facebook"
                placeholder="https://www.facebook.com/monEglise"
                leftSection={<PlatformIcon platform="FACEBOOK" size={20} />}
                {...form.getInputProps('facebookPageUrl')}
              />
              <TextInput
                label="Nom d’utilisateur TikTok"
                placeholder="monEglise"
                description="Sans le @ ; vous pouvez aussi coller le lien de votre profil."
                leftSection={<PlatformIcon platform="TIKTOK" size={20} />}
                rightSection={<IconAt size={16} color="var(--app-text-secondary)" />}
                {...form.getInputProps('tiktokUsername')}
                onBlur={(e) => form.setFieldValue('tiktokUsername', normalizeTiktokUsername(e.currentTarget.value))}
              />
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

/** Ajoute https:// si l'adresse a été saisie sans (« youtube.com/@eglise »). */
function withHttps(value: string): string {
  const v = value.trim();
  if (!v) return '';
  return /^https?:\/\//i.test(v) ? v.replace(/^http:\/\//i, 'https://') : `https://${v}`;
}

/** Vérifie qu'un lien de chaîne pointe bien vers la plateforme attendue. */
function channelLinkError(value: string, host: RegExp, platform: string, example: string): string | null {
  const v = withHttps(value);
  if (!v) return null;
  try {
    const url = new URL(v);
    return host.test(url.hostname) ? null : `Ce lien ne semble pas être un lien ${platform}. Exemple : ${example}`;
  } catch {
    return `Collez l’adresse complète, par exemple ${example}`;
  }
}
