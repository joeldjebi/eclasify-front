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
import { useT } from '@/i18n';
import { documentStatusLabels } from '@/utils/adminLabels';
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
  const { t } = useT();
  const statusBadge = (status: keyof typeof documentStatusLabels) => ({
    label: t(`verification.status.${status}`),
    color: documentStatusLabels[status].color,
  });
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
      notifySuccess(t('verification.uploaded'));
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
      notifyError(new Error(t('verification.tooLarge')));
      return;
    }
    upload.mutate({ type, file });
  };
  const remove = (id: string) =>
    modals.openConfirmModal({
      title: t('verification.removeTitle'),
      children: <Text size="sm">{t('verification.removeBody')}</Text>,
      labels: { confirm: t('common.remove'), cancel: t('common.cancel') },
      onConfirm: () =>
        void api.delete(`/organizations/${org.id}/documents/${id}`).then(async () => {
          notifySuccess(t('verification.removed'));
          await queryClient.invalidateQueries({ queryKey: key });
        }, notifyError),
    });

  return (
    <>
      <PageHeader title={t('verification.title')} description={t('verification.description')} />

      {verified ? (
        <Alert color="green" variant="light" radius="lg" mb="lg" icon={<IconShieldCheck size={20} />} title={t('verification.verifiedTitle')}>
          {t('verification.verifiedBody')}
        </Alert>
      ) : (
        <Card withBorder radius="lg" mb="lg">
          <Title order={4} mb="xs">
            {t('verification.howTitle')}
          </Title>
          <List spacing={6} size="sm" type="ordered">
            <List.Item>{t('verification.how1')}</List.Item>
            <List.Item>{t('verification.how2')}</List.Item>
            <List.Item>{t('verification.how3')}</List.Item>
          </List>
          {data.verificationStatus !== 'PENDING' && data.verificationNote && (
            <Alert color="orange" variant="light" radius="md" mt="md" title={t('verification.teamMessage')}>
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
                    <Text fw={600}>{t(`verification.type.${type}.label`)}</Text>
                    {type === 'AUTRE' && (
                      <Text size="xs" c="dimmed">
                        {t('verification.optional')}
                      </Text>
                    )}
                  </div>
                </Group>
                {(type !== 'AUTRE' || docs.length > 0) && <StatusBadge value={statusBadge(status)} dot />}
              </Group>
              <Text size="sm" c="dimmed" mb="sm">
                {t(`verification.type.${type}.help`)}
              </Text>
              <Stack gap={6} mb="sm">
                {docs.map((d) => (
                  <Card key={d.id} radius="md" p="xs" bg="var(--app-surface-muted)">
                    <Group justify="space-between" wrap="nowrap">
                      <div style={{ minWidth: 0 }}>
                        <Anchor href={d.url} target="_blank" rel="noopener noreferrer" size="sm" display="inline-flex" style={{ alignItems: 'center', gap: 4 }}>
                          <Text span truncate maw={220} size="sm">
                            {d.fileName ?? t('verification.document')}
                          </Text>
                          <IconExternalLink size={13} />
                        </Anchor>
                        <Text size="xs" c="dimmed">
                          {t('verification.fileMeta', { size: formatBytes(d.sizeBytes), date: formatDate(d.createdAt), status: t(`verification.status.${d.status}`) })}
                        </Text>
                        {d.status === 'REJECTED' && d.note && (
                          <Text size="xs" c="orange.8">
                            {t('verification.redo', { note: d.note })}
                          </Text>
                        )}
                      </div>
                      {!verified && d.status !== 'ACCEPTED' && (
                        <Button size="compact-xs" variant="subtle" color="gray" leftSection={<IconTrash size={13} />} onClick={() => remove(d.id)}>
                          {t('common.remove')}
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
                      {docs.length ? t('verification.sendAnother') : t('verification.send')}
                    </Button>
                  )}
                </FileButton>
              )}
            </Card>
          );
        })}
      </SimpleGrid>
      <Text size="xs" c="dimmed" mt="md">
        {t('verification.formats')}
      </Text>
    </>
  );
}
