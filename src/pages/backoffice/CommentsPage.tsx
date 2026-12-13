import { Button, Group, Text } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { api } from '@/api/client';
import type { Teaching } from '@/api/types';
import { CommentModeration } from '@/components/CommentModeration';
import { PageHeader } from '@/components/PageHeader';
import { useOrg } from '@/layouts/OrgContext';

/** Modération des commentaires des fidèles (branches où l'on peut publier). */
export function CommentsPage() {
  const { org } = useOrg();
  const [params, setParams] = useSearchParams();
  const teachingId = params.get('teaching') ?? undefined;
  const teaching = useQuery({
    queryKey: ['teachings', teachingId],
    queryFn: () => api.get<Teaching>(`/teachings/${teachingId}`),
    enabled: Boolean(teachingId),
  });

  return (
    <>
      <PageHeader
        title="Commentaires"
        description="Les commentaires des fidèles sur vos enseignements. Trois signalements masquent automatiquement un commentaire en attendant votre décision."
      />
      {teachingId && (
        <Group gap="xs" mb="md">
          <Text size="sm" c="dimmed">
            Enseignement :
          </Text>
          <Text size="sm" fw={600}>
            {teaching.data?.title ?? '…'}
          </Text>
          <Button size="xs" variant="subtle" color="gray" leftSection={<IconX size={14} />} onClick={() => setParams({})}>
            Tous les enseignements
          </Button>
        </Group>
      )}
      <CommentModeration
        key={teachingId ?? 'all'}
        path={`/organizations/${org.id}/comments`}
        filters={{ teachingId }}
        teachingLink={(c) => `/o/${org.id}/teachings/${c.teaching.id}`}
      />
    </>
  );
}
