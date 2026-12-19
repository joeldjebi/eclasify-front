import { Anchor, Button, Card, Group, Radio, Stack, Switch, Text, Textarea, TextInput, Title } from '@mantine/core';
import { IconAt } from '@tabler/icons-react';
import { useForm } from '@mantine/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Navigate } from 'react-router';
import { api } from '@/api/client';
import type { FinancialMode } from '@/api/types';
import { PageHeader } from '@/components/PageHeader';
import { t as translate, useT } from '@/i18n';
import { useOrg } from '@/layouts/OrgContext';
import { ACRONYM_PATTERN, normalizeAcronym, suggestAcronym } from '@/utils/acronym';
import { financialModeLabels } from '@/utils/labels';
import { normalizeTiktokUsername, TIKTOK_USERNAME_PATTERN } from '@/utils/lives';
import { PlatformIcon } from '@/components/Live';
import { notifyError, notifySuccess } from '@/utils/notify';
import { OrganizationLogoCard } from './OrganizationLogoCard';
import { ServiceFeesCard } from './ServiceFeesCard';

export function SettingsPage() {
  const { org } = useOrg();
  const { t } = useT();
  const queryClient = useQueryClient();
  const form = useForm({
    initialValues: {
      name: org.name,
      acronym: org.acronym ?? '',
      description: org.description ?? '',
      requireContentApproval: org.requireContentApproval,
      subtitlesAutoPublish: org.subtitlesAutoPublish ?? true,
      financialMode: org.financialMode,
      youtubeChannelUrl: org.youtubeChannelUrl ?? '',
      facebookPageUrl: org.facebookPageUrl ?? '',
      tiktokUsername: org.tiktokUsername ?? '',
    },
    validate: {
      youtubeChannelUrl: (v) =>
        channelLinkError(v, /(^|\.)(youtube\.com|youtu\.be)$/i, 'YouTube', t('settings.youtubeExample')),
      facebookPageUrl: (v) =>
        channelLinkError(v, /(^|\.)(facebook\.com|fb\.com|fb\.me)$/i, 'Facebook', t('settings.facebookExample')),
      tiktokUsername: (v) =>
        !v.trim() || TIKTOK_USERNAME_PATTERN.test(normalizeTiktokUsername(v))
          ? null
          : t('settings.tiktokInvalid'),
      acronym: (v) =>
        !v || ACRONYM_PATTERN.test(v) ? null : t('settings.acronymInvalid'),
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
      notifySuccess(t('settings.saved'));
      await queryClient.invalidateQueries({ queryKey: ['organizations'] });
    },
    onError: notifyError,
  });

  if (!org.isOrgAdmin) return <Navigate to={`/o/${org.id}`} replace />;

  return (
    <>
      <PageHeader title={t('settings.title')} />
      <OrganizationLogoCard org={org} />
      <Stack mt="md">
        <ServiceFeesCard orgId={org.id} />
      </Stack>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack mt="md">
          <Card withBorder radius="lg">
            <Stack>
              <Group align="flex-start" grow preventGrowOverflow={false} wrap="wrap">
                <TextInput label={t('settings.name')} style={{ flex: '3 1 260px' }} {...form.getInputProps('name')} />
                <TextInput
                  label={t('settings.acronym')}
                  placeholder={suggestion || t('settings.acronymPlaceholder')}
                  maxLength={12}
                  style={{ flex: '1 1 140px' }}
                  description={
                    suggestion && suggestion !== form.values.acronym ? (
                      <>
                        {t('settings.suggestion')}{' '}
                        <Anchor component="button" type="button" size="xs" onClick={() => form.setFieldValue('acronym', suggestion)}>
                          {suggestion}
                        </Anchor>
                      </>
                    ) : (
                      t('settings.acronymHelp')
                    )
                  }
                  {...form.getInputProps('acronym')}
                  onChange={(e) => form.setFieldValue('acronym', normalizeAcronym(e.currentTarget.value))}
                />
              </Group>
              <Textarea label={t('settings.description')} minRows={3} {...form.getInputProps('description')} />
            </Stack>
          </Card>
          <Card withBorder radius="lg">
            <Stack>
              <div>
                <Title order={4}>{t('settings.channelsTitle')}</Title>
                <Text size="sm" c="dimmed">
                  {t('settings.channelsHelp')}
                </Text>
              </div>
              <TextInput
                label={t('settings.youtube')}
                placeholder={t('settings.youtubeExample')}
                leftSection={<PlatformIcon platform="YOUTUBE" size={20} />}
                {...form.getInputProps('youtubeChannelUrl')}
              />
              <TextInput
                label={t('settings.facebook')}
                placeholder={t('settings.facebookExample')}
                leftSection={<PlatformIcon platform="FACEBOOK" size={20} />}
                {...form.getInputProps('facebookPageUrl')}
              />
              <TextInput
                label={t('settings.tiktok')}
                placeholder={t('settings.tiktokPlaceholder')}
                description={t('settings.tiktokHelp')}
                leftSection={<PlatformIcon platform="TIKTOK" size={20} />}
                rightSection={<IconAt size={16} color="var(--app-text-secondary)" />}
                {...form.getInputProps('tiktokUsername')}
                onBlur={(e) => form.setFieldValue('tiktokUsername', normalizeTiktokUsername(e.currentTarget.value))}
              />
            </Stack>
          </Card>
          <Card withBorder radius="lg">
            <Switch
              label={t('settings.approval')}
              description={t('settings.approvalHelp')}
              {...form.getInputProps('requireContentApproval', { type: 'checkbox' })}
            />
          </Card>
          <Card withBorder radius="lg">
            <Switch
              label={t('settings.subtitlesAutoPublish')}
              description={t('settings.subtitlesAutoPublishHelp')}
              {...form.getInputProps('subtitlesAutoPublish', { type: 'checkbox' })}
            />
          </Card>
          <Card withBorder radius="lg">
            <Radio.Group label={t('settings.financialMode')} {...form.getInputProps('financialMode')}>
              <Stack mt="xs" gap="xs">
                {(['DECENTRALIZED', 'CENTRALIZED', 'SHARED'] as FinancialMode[]).map((mode) => (
                  <Radio key={mode} value={mode} label={financialModeLabels[mode]} disabled={mode === 'SHARED'} />
                ))}
              </Stack>
            </Radio.Group>
            <Text size="xs" c="dimmed" mt="sm">
              {t('settings.seedsSoon')}
            </Text>
          </Card>
          <Group justify="flex-end">
            <Button type="submit" loading={save.isPending} disabled={!form.isDirty()}>
              {t('common.save')}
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
    return host.test(url.hostname) ? null : translate('settings.wrongPlatform', { platform, example });
  } catch {
    return translate('settings.fullUrl', { example });
  }
}
