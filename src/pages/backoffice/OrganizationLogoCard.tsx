import { Button, Card, FileButton, Group, Stack, Text } from '@mantine/core';
import { IconPhotoUp, IconTrash } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { api } from '@/api/client';
import type { Media, Organization } from '@/api/types';
import { OrgLogo } from '@/components/OrgLogo';
import { notifyError, notifySuccess } from '@/utils/notify';

const LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const LOGO_MAX_BYTES = 5 * 1024 * 1024;

/** Logo du ministère : aperçu, envoi d'une nouvelle image (sur l'église mère) et retrait. */
export function OrganizationLogoCard({ org }: { org: Organization }) {
  const queryClient = useQueryClient();
  // Permet de choisir à nouveau le même fichier après une erreur
  const resetRef = useRef<() => void>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['organizations'] });

  const change = useMutation({
    mutationFn: async (file: File) => {
      if (!LOGO_TYPES.includes(file.type)) {
        throw new Error('Format non accepté : choisissez une image JPEG, PNG ou WebP.');
      }
      if (file.size > LOGO_MAX_BYTES) {
        throw new Error('Image trop lourde : 5 Mo maximum.');
      }
      const form = new FormData();
      form.append('kind', 'IMAGE');
      form.append('file', file);
      const media = await api.upload<Media>(`/branches/${org.mainBranchId}/media`, form);
      return api.patch<Organization>(`/organizations/${org.id}`, { logoMediaId: media.id });
    },
    onSuccess: async () => {
      notifySuccess('Logo mis à jour.');
      await refresh();
    },
    onError: notifyError,
    onSettled: () => resetRef.current?.(),
  });

  const remove = useMutation({
    mutationFn: () => api.patch<Organization>(`/organizations/${org.id}`, { logoMediaId: null }),
    onSuccess: async () => {
      notifySuccess('Logo retiré.');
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
            <Text fw={600}>Logo du ministère</Text>
            <Text size="sm" c="dimmed">
              Affiché dans l’application mobile et le back-office. Image carrée conseillée, JPEG, PNG ou WebP, 5 Mo maximum.
            </Text>
          </div>
          <Group gap="sm">
            <FileButton resetRef={resetRef} onChange={(file) => file && change.mutate(file)} accept={LOGO_TYPES.join(',')}>
              {(props) => (
                <Button {...props} variant="light" leftSection={<IconPhotoUp size={16} />} loading={change.isPending} disabled={remove.isPending}>
                  {hasLogo ? 'Changer le logo' : 'Ajouter un logo'}
                </Button>
              )}
            </FileButton>
            {hasLogo && (
              <Button
                variant="subtle"
                color="red"
                leftSection={<IconTrash size={16} />}
                loading={remove.isPending}
                disabled={change.isPending}
                onClick={() => remove.mutate()}
              >
                Retirer
              </Button>
            )}
          </Group>
        </Stack>
      </Group>
    </Card>
  );
}
