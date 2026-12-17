import { Button, Card, FileButton, Group, Stack, Text } from '@mantine/core';
import { IconLink, IconPhotoUp, IconTrash } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { api } from '@/api/client';
import type { Media, Organization } from '@/api/types';
import { ImageLinkField } from '@/components/ImageLinkField';
import { OrgLogo } from '@/components/OrgLogo';
import { useT } from '@/i18n';
import { notifyError, notifySuccess } from '@/utils/notify';

const LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const LOGO_MAX_BYTES = 5 * 1024 * 1024;

/** Logo du ministère : aperçu, envoi d'une nouvelle image (sur l'église mère) et retrait. */
export function OrganizationLogoCard({ org }: { org: Organization }) {
  const queryClient = useQueryClient();
  const { t } = useT();
  // Permet de choisir à nouveau le même fichier après une erreur
  const resetRef = useRef<() => void>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['organizations'] });

  const change = useMutation({
    mutationFn: async (file: File) => {
      if (!LOGO_TYPES.includes(file.type)) {
        throw new Error(t('settings.logo.badFormat'));
      }
      if (file.size > LOGO_MAX_BYTES) {
        throw new Error(t('settings.logo.tooLarge'));
      }
      const form = new FormData();
      form.append('kind', 'IMAGE');
      form.append('file', file);
      const media = await api.upload<Media>(`/branches/${org.mainBranchId}/media`, form);
      return api.patch<Organization>(`/organizations/${org.id}`, { logoMediaId: media.id });
    },
    onSuccess: async () => {
      notifySuccess(t('settings.logo.updated'));
      await refresh();
    },
    onError: notifyError,
    onSettled: () => resetRef.current?.(),
  });

  const [linking, setLinking] = useState(false);
  const setLink = useMutation({
    mutationFn: (logoUrl: string) => api.patch<Organization>(`/organizations/${org.id}`, { logoUrl }),
    onSuccess: async () => {
      notifySuccess(t('settings.logo.updated'));
      setLinking(false);
      await refresh();
    },
    onError: notifyError,
  });

  const remove = useMutation({
    mutationFn: () => api.patch<Organization>(`/organizations/${org.id}`, { logoMediaId: null }),
    onSuccess: async () => {
      notifySuccess(t('settings.logo.removed'));
      await refresh();
    },
    onError: notifyError,
  });

  const hasLogo = Boolean(org.logoUrl);

  return (
    <Card withBorder radius="lg">
      <Group gap="lg" wrap="nowrap" align="center">
        <OrgLogo name={org.name} logoUrl={org.logoUrl} size={88} radius={20} />
        <Stack gap={8} style={{ minWidth: 0 }}>
          <div>
            <Text fw={600}>{t('settings.logo.title')}</Text>
            <Text size="sm" c="dimmed">
              {t('settings.logo.help')}
            </Text>
          </div>
          <Group gap="sm">
            <FileButton resetRef={resetRef} onChange={(file) => file && change.mutate(file)} accept={LOGO_TYPES.join(',')}>
              {(props) => (
                <Button {...props} variant="light" leftSection={<IconPhotoUp size={16} />} loading={change.isPending} disabled={remove.isPending}>
                  {hasLogo ? t('settings.logo.change') : t('settings.logo.add')}
                </Button>
              )}
            </FileButton>
            <Button
              variant="default"
              leftSection={<IconLink size={16} />}
              disabled={linking || change.isPending || remove.isPending}
              onClick={() => setLinking(true)}
            >
              {t('settings.logo.useLink')}
            </Button>
            {hasLogo && (
              <Button
                variant="subtle"
                color="red"
                leftSection={<IconTrash size={16} />}
                loading={remove.isPending}
                disabled={change.isPending}
                onClick={() => remove.mutate()}
              >
                {t('common.remove')}
              </Button>
            )}
          </Group>
          {linking && (
            <ImageLinkField
              labels={{
                link: t('settings.logo.linkLabel'),
                invalid: t('settings.logo.linkInvalid'),
                loadError: t('settings.logo.linkLoadError'),
                preview: t('settings.logo.linkPreview'),
              }}
              confirmLabel={t('common.save')}
              loading={setLink.isPending}
              onCancel={() => setLinking(false)}
              onConfirm={(url) => setLink.mutate(url)}
            />
          )}
        </Stack>
      </Group>
    </Card>
  );
}
