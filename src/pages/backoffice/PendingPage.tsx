import { Anchor, Text } from '@mantine/core';
import { IconCheck, IconChecklist, IconExternalLink } from '@tabler/icons-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate, useNavigate } from 'react-router';
import { api } from '@/api/client';
import type { Teaching } from '@/api/types';
import { DataTable, type DataTableColumn, useTableState } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { useOrg } from '@/layouts/OrgContext';
import { runBulk } from '@/utils/bulk';
import { formatDateTime, formatDuration, fullName } from '@/utils/format';

/** Enseignements des branches en attente de l'accord de l'administrateur. */
export function PendingPage() {
  const { org } = useOrg();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const table = useTableState({ defaultSort: { key: 'updatedAt', direction: 'asc' } });
  const pending = useQuery({
    queryKey: ['organizations', org.id, 'teachings', 'pending'],
    queryFn: () => api.get<Teaching[]>(`/organizations/${org.id}/teachings/pending`),
    enabled: org.isOrgAdmin,
  });

  if (!org.isOrgAdmin) return <Navigate to={`/o/${org.id}`} replace />;

  const columns: DataTableColumn<Teaching>[] = [
    {
      key: 'title',
      header: 'Titre',
      sortable: true,
      card: 'title',
      value: (t) => t.title,
      render: (t) => (
        <div>
          <Text fw={600}>{t.title}</Text>
          {t.scheduledAt && (
            <Text size="xs" c="blue.7">
              Publication souhaitée le {formatDateTime(t.scheduledAt)}
            </Text>
          )}
        </div>
      ),
    },
    { key: 'branch', header: 'Branche', sortable: true, value: (t) => t.branch.name },
    { key: 'preacher', header: 'Prédicateur', sortable: true, visibleFrom: 'sm', value: (t) => fullName(t.preacher) },
    { key: 'duration', header: 'Durée', numeric: true, visibleFrom: 'md', value: (t) => t.media?.durationSec ?? null, render: (t) => formatDuration(t.media?.durationSec) },
    { key: 'updatedAt', header: 'Soumis le', sortable: true, value: (t) => t.updatedAt, render: (t) => formatDateTime(t.updatedAt) },
  ];

  return (
    <>
      <PageHeader
        title="À valider"
        description={
          org.requireContentApproval ? (
            'Enseignements des branches en attente de votre accord. Ouvrez-en un pour l’écouter, le valider ou le refuser avec un commentaire.'
          ) : (
            <>
              La validation est désactivée : les enseignements sont publiés directement.{' '}
              <Anchor component={Link} to={`/o/${org.id}/settings`}>
                Activer la validation
              </Anchor>
            </>
          )
        }
      />
      <DataTable
        columns={columns}
        data={pending.data}
        rowKey={(t) => t.id}
        unit={['enseignement', 'enseignements']}
        state={table}
        mode="client"
        loading={pending.isLoading}
        error={pending.error}
        onRetry={() => void pending.refetch()}
        search={{ placeholder: 'Rechercher…', text: (t) => `${t.title} ${t.branch.name} ${fullName(t.preacher)}` }}
        empty={{ icon: IconChecklist, title: 'Rien à valider', description: 'Les messages envoyés par vos branches apparaîtront ici.' }}
        onRowClick={(t) => navigate(`/o/${org.id}/teachings/${t.id}`)}
        rowLabel={(t) => `Ouvrir ${t.title}`}
        rowActions={(t) => [{ label: 'Ouvrir et écouter', icon: IconExternalLink, onClick: () => navigate(`/o/${org.id}/teachings/${t.id}`) }]}
        bulkActions={[
          {
            label: 'Valider et publier',
            icon: IconCheck,
            color: 'green',
            confirm: (rows) => `${rows.length} enseignement(s) seront publiés dans l’application (ou à la date souhaitée).`,
            onClick: async (rows) => {
              await runBulk(rows, (t) => api.post(`/teachings/${t.id}/approve`), {
                done: (n) => `${n} enseignement(s) validé(s).`,
                label: (t) => t.title,
              });
              await queryClient.invalidateQueries({ queryKey: ['organizations', org.id] });
            },
          },
        ]}
      />
    </>
  );
}
