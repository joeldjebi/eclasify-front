import { Anchor, Button, Card, Group, Modal, Stack, Text, Textarea, Title } from '@mantine/core';
import { IconCheck, IconExternalLink, IconFileText, IconRotate } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { type OrganizationDocument, type OrganizationDocuments, organizationDocumentsKey, useOrganizationDocuments } from '@/api/admin';
import { api } from '@/api/client';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { StatusBadge } from '@/components/StatusBadge';
import { documentStatusLabels, documentTypeLabels } from '@/utils/adminLabels';
import { formatBytes, formatDateTime } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';

/** Liste de contrôle des pièces attendues (utilisée aussi dans la décision de vérification). */
export function DocumentsChecklist({ data }: { data: OrganizationDocuments }) {
  return (
    <Stack gap={6}>
      {data.checklist.map((c) => (
        <Group key={c.type} justify="space-between" wrap="nowrap">
          <Text size="sm">{documentTypeLabels[c.type].label}</Text>
          <StatusBadge value={documentStatusLabels[c.status]} dot />
        </Group>
      ))}
    </Stack>
  );
}

/** Pièces justificatives d'un ministère : aperçu, téléchargement, décision par pièce. */
export function OrganizationDocumentsReview({ orgId }: { orgId: string }) {
  const queryClient = useQueryClient();
  const query = useOrganizationDocuments(orgId);
  const [rejecting, setRejecting] = useState<OrganizationDocument | null>(null);
  const [note, setNote] = useState('');
  const review = useMutation({
    mutationFn: (body: { id: string; status: 'ACCEPTED' | 'REJECTED' | 'PENDING'; note?: string }) =>
      api.patch(`/admin/organizations/${orgId}/documents/${body.id}`, { status: body.status, note: body.note }),
    onSuccess: async (_d, body) => {
      notifySuccess(body.status === 'ACCEPTED' ? 'Pièce acceptée.' : body.status === 'REJECTED' ? 'Pièce à refaire : le ministère verra le motif.' : 'Pièce remise en attente.');
      setRejecting(null);
      setNote('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: organizationDocumentsKey(orgId) }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'pending'] }),
      ]);
    },
    onError: notifyError,
  });

  return (
    <Card withBorder radius="lg" mb="lg">
      <Title order={4} mb={4}>
        Pièces justificatives
      </Title>
      {query.isLoading ? (
        <LoadingState />
      ) : query.error || !query.data ? (
        <ErrorState error={query.error} />
      ) : (
        <>
          <Text size="sm" c="dimmed" mb="sm">
            {query.data.complete ? 'Toutes les pièces attendues sont acceptées.' : 'Vérifiez chaque pièce avant de vérifier le ministère.'}
          </Text>
          <DocumentsChecklist data={query.data} />
          <Stack gap="sm" mt="md">
            {query.data.documents.length === 0 ? (
              <Text size="sm" c="dimmed">
                Aucune pièce envoyée pour le moment.
              </Text>
            ) : (
              query.data.documents.map((d) => (
                <Card key={d.id} radius="md" bg="var(--app-surface-muted)" p="sm">
                  <Group justify="space-between" wrap="wrap" gap="sm">
                    <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                      <IconFileText size={24} stroke={1.5} color="var(--mantine-color-blue-6)" />
                      <div style={{ minWidth: 0 }}>
                        <Group gap="xs">
                          <Text fw={600} size="sm">
                            {documentTypeLabels[d.type].label}
                          </Text>
                          <StatusBadge value={documentStatusLabels[d.status]} dot />
                        </Group>
                        <Text size="xs" c="dimmed" truncate maw={360}>
                          {d.fileName ?? 'Fichier'} · {formatBytes(d.sizeBytes)} · envoyé le {formatDateTime(d.createdAt)}
                        </Text>
                        {d.note && (
                          <Text size="xs" c="orange.8">
                            Motif : {d.note}
                          </Text>
                        )}
                      </div>
                    </Group>
                    <Group gap="xs">
                      <Anchor href={d.url} target="_blank" rel="noopener noreferrer" size="sm" display="inline-flex" style={{ alignItems: 'center', gap: 4 }}>
                        Ouvrir <IconExternalLink size={14} />
                      </Anchor>
                      {d.status !== 'ACCEPTED' && (
                        <Button size="xs" color="green" variant="light" leftSection={<IconCheck size={14} />} loading={review.isPending} onClick={() => review.mutate({ id: d.id, status: 'ACCEPTED' })}>
                          Accepter
                        </Button>
                      )}
                      {d.status !== 'REJECTED' && (
                        <Button size="xs" color="orange" variant="light" onClick={() => setRejecting(d)}>
                          À refaire
                        </Button>
                      )}
                      {d.status !== 'PENDING' && (
                        <Button size="xs" variant="subtle" color="gray" leftSection={<IconRotate size={14} />} onClick={() => review.mutate({ id: d.id, status: 'PENDING' })}>
                          En attente
                        </Button>
                      )}
                    </Group>
                  </Group>
                </Card>
              ))
            )}
          </Stack>
          <Text size="xs" c="dimmed" mt="sm">
            Les liens d’ouverture expirent après 15 minutes : rechargez la page si besoin.
          </Text>
        </>
      )}
      <Modal opened={rejecting !== null} onClose={() => setRejecting(null)} title="Demander une nouvelle pièce">
        <Stack>
          <Textarea
            label="Motif, en mots simples (le ministère le verra)"
            placeholder="Ex : la photo est floue, merci d’en envoyer une plus nette."
            required
            minRows={3}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.currentTarget.value)}
          />
          <Button
            color="orange"
            disabled={note.trim().length < 3}
            loading={review.isPending}
            onClick={() => rejecting && review.mutate({ id: rejecting.id, status: 'REJECTED', note: note.trim() })}
          >
            Envoyer
          </Button>
        </Stack>
      </Modal>
    </Card>
  );
}
