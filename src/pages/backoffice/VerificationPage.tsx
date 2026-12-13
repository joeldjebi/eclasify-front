import { Alert, Anchor, Button, Card, FileButton, Group, List, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconCircleCheck, IconExternalLink, IconFileText, IconShieldCheck, IconTrash, IconUpload } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate } from 'react-router';
import type { DocumentType, OrganizationDocuments } from '@/api/admin';
import { api } from '@/api/client';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { useOrg } from '@/layouts/OrgContext';
import { documentStatusLabels, documentTypeLabels } from '@/utils/adminLabels';
import { formatBytes, formatDate } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';

const ORDER: DocumentType[] = ['STATUTS', 'RECEPISSE', 'PIECE_IDENTITE_RESPONSABLE', 'AUTRE'];
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Vérification du ministère (administrateur) : envoi des pièces justificatives,
 * expliqué en mots simples, et suivi de leur examen par l'équipe Eclesify.
 */
export function VerificationPage() {
  const { org } = useOrg();
  const queryClient = useQueryClient();
  const key = ['organizations', org.id, 'documents'];
  const query = useQuery({
    queryKey: key,
    queryFn: () => api.get<OrganizationDocuments>(`/organizations/${org.id}/documents`),
    enabled: org.isOrgAdmin,
  });
  const upload = useMutation({
    mutationFn: ({ type, file }: { type: DocumentType; file: File }) => {
      const form = new FormData();
      form.append('type', type);
      form.append('file', file);
      return api.upload(`/organizations/${org.id}/documents`, form);
    },
    onSuccess: async () => {
      notifySuccess('Merci ! Votre document a bien été envoyé.');
      await queryClient.invalidateQueries({ queryKey: key });
    },
    onError: notifyError,
  });

  if (!org.isOrgAdmin) return <Navigate to={`/o/${org.id}`} replace />;
  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState error={query.error} />;
  const data = query.data;
  const verified = data.verificationStatus === 'VERIFIED';

  const send = (type: DocumentType, file: File | null) => {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      notifyError(new Error('Ce fichier est trop lourd (10 Mo maximum). Essayez une photo moins grande ou un PDF plus léger.'));
      return;
    }
    upload.mutate({ type, file });
  };
  const remove = (id: string) =>
    modals.openConfirmModal({
      title: 'Retirer ce document ?',
      children: <Text size="sm">Vous pourrez en envoyer un autre ensuite.</Text>,
      labels: { confirm: 'Retirer', cancel: 'Annuler' },
      onConfirm: () =>
        void api.delete(`/organizations/${org.id}/documents/${id}`).then(async () => {
          notifySuccess('Document retiré.');
          await queryClient.invalidateQueries({ queryKey: key });
        }, notifyError),
    });

  return (
    <>
      <PageHeader title="Vérification du ministère" description="Envoyez quelques documents pour que l’équipe Eclesify confirme que votre ministère existe bien." />

      {verified ? (
        <Alert color="green" variant="light" radius="lg" mb="lg" icon={<IconShieldCheck size={20} />} title="Votre ministère est vérifié">
          Vous pouvez publier vos enseignements. Rien d’autre à faire ici.
        </Alert>
      ) : (
        <Card withBorder radius="lg" mb="lg">
          <Title order={4} mb="xs">
            Comment ça marche ?
          </Title>
          <List spacing={6} size="sm" type="ordered">
            <List.Item>Pour chaque document ci-dessous, appuyez sur « Envoyer ». Un PDF ou une simple photo bien nette suffit.</List.Item>
            <List.Item>L’équipe Eclesify regarde vos documents, en général sous quelques jours.</List.Item>
            <List.Item>Si un document doit être refait, vous verrez ici la raison : il suffit d’en envoyer un nouveau.</List.Item>
          </List>
          {data.verificationStatus !== 'PENDING' && data.verificationNote && (
            <Alert color="orange" variant="light" radius="md" mt="md" title="Message de l’équipe Eclesify">
              {data.verificationNote}
            </Alert>
          )}
        </Card>
      )}

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        {ORDER.map((type) => {
          const docs = data.documents.filter((d) => d.type === type);
          const status = data.checklist.find((c) => c.type === type)?.status ?? (docs.length ? docs[0].status : 'MISSING');
          const accepted = status === 'ACCEPTED';
          return (
            <Card key={type} withBorder radius="lg">
              <Group justify="space-between" align="flex-start" wrap="nowrap" mb="xs">
                <Group gap="sm" wrap="nowrap">
                  <ThemeIcon variant="light" radius="xl" size={36} color={accepted ? 'green' : 'blue'}>
                    {accepted ? <IconCircleCheck size={20} /> : <IconFileText size={20} />}
                  </ThemeIcon>
                  <div>
                    <Text fw={600}>{documentTypeLabels[type].label}</Text>
                    {type === 'AUTRE' && (
                      <Text size="xs" c="dimmed">
                        Facultatif
                      </Text>
                    )}
                  </div>
                </Group>
                {(type !== 'AUTRE' || docs.length > 0) && <StatusBadge value={documentStatusLabels[status]} dot />}
              </Group>
              <Text size="sm" c="dimmed" mb="sm">
                {documentTypeLabels[type].help}
              </Text>
              <Stack gap={6} mb="sm">
                {docs.map((d) => (
                  <Card key={d.id} radius="md" p="xs" bg="var(--app-surface-muted)">
                    <Group justify="space-between" wrap="nowrap">
                      <div style={{ minWidth: 0 }}>
                        <Anchor href={d.url} target="_blank" rel="noopener noreferrer" size="sm" display="inline-flex" style={{ alignItems: 'center', gap: 4 }}>
                          <Text span truncate maw={220} size="sm">
                            {d.fileName ?? 'Document'}
                          </Text>
                          <IconExternalLink size={13} />
                        </Anchor>
                        <Text size="xs" c="dimmed">
                          {formatBytes(d.sizeBytes)} · envoyé le {formatDate(d.createdAt)} · {documentStatusLabels[d.status].label}
                        </Text>
                        {d.status === 'REJECTED' && d.note && (
                          <Text size="xs" c="orange.8">
                            À refaire : {d.note}
                          </Text>
                        )}
                      </div>
                      {!verified && d.status !== 'ACCEPTED' && (
                        <Button size="compact-xs" variant="subtle" color="gray" leftSection={<IconTrash size={13} />} onClick={() => remove(d.id)}>
                          Retirer
                        </Button>
                      )}
                    </Group>
                  </Card>
                ))}
              </Stack>
              {!accepted && (
                <FileButton accept="application/pdf,image/jpeg,image/png" onChange={(f) => send(type, f)}>
                  {(props) => (
                    <Button {...props} variant={docs.length ? 'light' : 'filled'} leftSection={<IconUpload size={16} />} loading={upload.isPending && upload.variables?.type === type}>
                      {docs.length ? 'Envoyer un autre fichier' : 'Envoyer'}
                    </Button>
                  )}
                </FileButton>
              )}
            </Card>
          );
        })}
      </SimpleGrid>
      <Text size="xs" c="dimmed" mt="md">
        Formats acceptés : PDF, JPEG ou PNG, 10 Mo au maximum. Vos documents ne sont vus que par l’équipe Eclesify.
      </Text>
    </>
  );
}
