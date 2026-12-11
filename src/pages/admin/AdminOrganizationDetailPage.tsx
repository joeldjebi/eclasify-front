import { Alert, Anchor, Button, Card, Group, List, Modal, SimpleGrid, Stack, Text, Textarea, Title } from '@mantine/core';
import { IconArrowLeft, IconCheck, IconPlayerPause, IconX } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '@/api/client';
import type { AdminOrganizationDetail, VerificationStatus } from '@/api/types';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDate, formatDateTime, fullName } from '@/utils/format';
import { verificationLabels } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';

export function AdminOrganizationDetailPage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const [decision, setDecision] = useState<'REJECTED' | 'SUSPENDED' | null>(null);
  const [note, setNote] = useState('');

  const query = useQuery({
    queryKey: ['admin', 'organizations', id],
    queryFn: () => api.get<AdminOrganizationDetail>(`/admin/organizations/${id}`),
  });

  const setVerification = useMutation({
    mutationFn: (body: { status: VerificationStatus; note?: string }) =>
      api.patch(`/admin/organizations/${id}/verification`, body),
    onSuccess: async (_data, body) => {
      notifySuccess(`Statut mis à jour : ${verificationLabels[body.status].label}.`);
      setDecision(null);
      setNote('');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'organizations'] });
    },
    onError: notifyError,
  });

  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState error={query.error} />;
  const org = query.data;
  const branchName = (id: string | null) => org.branches.find((b) => b.id === id)?.name;

  return (
    <>
      <Anchor component={Link} to="/admin/organizations" size="sm" mb="sm" display="inline-flex" style={{ alignItems: 'center', gap: 4 }}>
        <IconArrowLeft size={14} /> Ministères
      </Anchor>
      <PageHeader
        title={org.name}
        description={`${org.country.name} · inscrit le ${formatDate(org.createdAt)}`}
        actions={<StatusBadge value={verificationLabels[org.verificationStatus]} />}
      />

      {org.verificationNote && (
        <Alert color="gray" mb="lg" title="Motif enregistré">
          {org.verificationNote}
        </Alert>
      )}

      <Card withBorder radius="lg" mb="lg">
        <Group justify="space-between">
          <Text fw={600}>Décision</Text>
          <Group>
            {org.verificationStatus !== 'VERIFIED' && (
              <Button color="green" leftSection={<IconCheck size={16} />} loading={setVerification.isPending} onClick={() => setVerification.mutate({ status: 'VERIFIED' })}>
                Vérifier le ministère
              </Button>
            )}
            {org.verificationStatus === 'PENDING' && (
              <Button color="red" variant="light" leftSection={<IconX size={16} />} onClick={() => setDecision('REJECTED')}>
                Refuser
              </Button>
            )}
            {org.verificationStatus === 'VERIFIED' && (
              <Button color="gray" variant="light" leftSection={<IconPlayerPause size={16} />} onClick={() => setDecision('SUSPENDED')}>
                Suspendre
              </Button>
            )}
          </Group>
        </Group>
        {org.verifiedAt && (
          <Text size="sm" c="dimmed" mt="xs">
            Vérifié le {formatDateTime(org.verifiedAt)}
          </Text>
        )}
      </Card>

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <Card withBorder radius="lg">
          <Title order={4} mb="sm">
            Responsables
          </Title>
          <Stack gap="sm">
            {org.admins.map((a) => (
              <div key={a.id}>
                <Text fw={500}>{fullName(a)}</Text>
                <Text size="sm" c="dimmed">
                  {[a.email, a.phone].filter(Boolean).join(' · ')}
                </Text>
              </div>
            ))}
          </Stack>
          {org.description && (
            <>
              <Title order={5} mt="lg" mb={4}>
                Description
              </Title>
              <Text size="sm">{org.description}</Text>
            </>
          )}
          <Title order={5} mt="lg" mb={4}>
            Pièces justificatives
          </Title>
          <Text size="sm" c="dimmed">
            {org.documents.length === 0 ? 'Aucune pièce déposée pour le moment.' : `${org.documents.length} pièce(s)`}
          </Text>
        </Card>
        <Card withBorder radius="lg">
          <Title order={4} mb="sm">
            Branches ({org.branches.length})
          </Title>
          <List spacing={4} size="sm">
            {org.branches.map((b) => (
              <List.Item key={b.id}>
                <b>{b.name}</b>
                {b.city ? ` · ${b.city}` : ''}
                {b.parentId ? ` · sous ${branchName(b.parentId)}` : ' · église mère'}
                {!b.isActive && ' · désactivée'}
              </List.Item>
            ))}
          </List>
        </Card>
      </SimpleGrid>

      <Modal opened={decision !== null} onClose={() => setDecision(null)} title={decision === 'REJECTED' ? 'Refuser le ministère' : 'Suspendre le ministère'}>
        <Stack>
          <Textarea label="Motif (communiqué au ministère)" required minRows={3} value={note} onChange={(e) => setNote(e.currentTarget.value)} />
          <Button
            color="red"
            disabled={note.trim().length < 3}
            loading={setVerification.isPending}
            onClick={() => decision && setVerification.mutate({ status: decision, note: note.trim() })}
          >
            Confirmer
          </Button>
        </Stack>
      </Modal>
    </>
  );
}
