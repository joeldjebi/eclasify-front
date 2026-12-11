import { Card, Table, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { Navigate, useNavigate } from 'react-router';
import { api } from '@/api/client';
import type { Teaching } from '@/api/types';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { useOrg } from '@/layouts/OrgContext';
import { formatDateTime, formatDuration, fullName } from '@/utils/format';

export function PendingPage() {
  const { org } = useOrg();
  const navigate = useNavigate();
  const pending = useQuery({
    queryKey: ['organizations', org.id, 'teachings', 'pending'],
    queryFn: () => api.get<Teaching[]>(`/organizations/${org.id}/teachings/pending`),
    enabled: org.isOrgAdmin,
  });

  if (!org.isOrgAdmin) return <Navigate to={`/o/${org.id}`} replace />;

  return (
    <>
      <PageHeader
        title="À valider"
        description={
          org.requireContentApproval
            ? 'Enseignements des branches en attente de votre accord.'
            : 'La validation est désactivée : les enseignements sont publiés directement. Activez-la dans les paramètres.'
        }
      />
      <Card withBorder radius="lg" p={0}>
        {pending.isLoading ? (
          <LoadingState />
        ) : pending.error ? (
          <ErrorState error={pending.error} />
        ) : pending.data?.length === 0 ? (
          <Text c="dimmed" ta="center" py="xl">
            Rien à valider pour le moment.
          </Text>
        ) : (
          <Table highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Titre</Table.Th>
                <Table.Th>Branche</Table.Th>
                <Table.Th>Prédicateur</Table.Th>
                <Table.Th>Durée</Table.Th>
                <Table.Th>Soumis le</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {pending.data?.map((t) => (
                <Table.Tr key={t.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/o/${org.id}/teachings/${t.id}`)}>
                  <Table.Td fw={500}>{t.title}</Table.Td>
                  <Table.Td>{t.branch.name}</Table.Td>
                  <Table.Td>{fullName(t.preacher)}</Table.Td>
                  <Table.Td>{formatDuration(t.media?.durationSec)}</Table.Td>
                  <Table.Td>{formatDateTime(t.updatedAt)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
