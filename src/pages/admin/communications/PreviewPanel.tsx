import { Box, Card, Divider, Group, Loader, Skeleton, Stack, Text } from '@mantine/core';
import { IconEyeOff } from '@tabler/icons-react';
import type { UseQueryResult } from '@tanstack/react-query';
import type { MailPreview } from '@/api/communications';
import { EmptyState } from '@/components/EmptyState';

/** Aperçu de l'e-mail tel que le recevront les administrateurs (rendu côté serveur, mis à jour en direct). */
export function PreviewPanel({ preview, subject, recipients, height, hasContent }: { preview: UseQueryResult<MailPreview>; subject: string; recipients: string; height: number | string; hasContent: boolean }) {
  return (
    <Card p={0} style={{ overflow: 'hidden' }} aria-label="Aperçu de l’e-mail">
      <Stack gap={4} p="md" pb="sm">
        <Group justify="space-between" wrap="nowrap">
          <Text fw={600}>Aperçu</Text>
          {preview.isFetching ? (
            <Group gap={6}>
              <Loader size={12} />
              <Text size="xs" c="dimmed">
                Mise à jour…
              </Text>
            </Group>
          ) : (
            <Text size="xs" c="dimmed">
              En direct
            </Text>
          )}
        </Group>
        <Box fz="xs" c="dimmed" style={{ lineHeight: 1.6 }}>
          <div>
            <b>De :</b> Eclesify &lt;no-reply&gt;
          </div>
          <div>
            <b>À :</b> {recipients}
          </div>
          <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            <b>Objet :</b> {subject.trim() || 'Sujet de l’e-mail'}
          </div>
        </Box>
      </Stack>
      <Divider />
      {preview.isError && !preview.data ? (
        <EmptyState icon={IconEyeOff} py={40} title="Aperçu indisponible" description="L’aperçu n’a pas pu être généré. Continuez à écrire : il se mettra à jour au prochain essai." />
      ) : preview.data ? (
        <iframe
          title="Aperçu de l’e-mail"
          sandbox=""
          srcDoc={preview.data.html}
          style={{ width: '100%', height, border: 0, display: 'block', background: '#fff', opacity: hasContent ? 1 : 0.55, transition: 'opacity 150ms' }}
        />
      ) : (
        <Skeleton h={height} radius={0} />
      )}
    </Card>
  );
}
