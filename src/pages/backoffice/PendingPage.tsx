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
import { useT } from '@/i18n';
import { formatDateTime, formatDuration, fullName } from '@/utils/format';

/** Enseignements des branches en attente de l'accord de l'administrateur. */
export function PendingPage() {
  const { org } = useOrg();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t } = useT();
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
      header: t('teachings.colTitle'),
      sortable: true,
      card: 'title',
      value: (item) => item.title,
      render: (item) => (
        <div>
          <Text fw={600}>{item.title}</Text>
          {item.scheduledAt && (
            <Text size="xs" c="blue.7">
              {t('pending.requestedOn', { date: formatDateTime(item.scheduledAt) })}
            </Text>
          )}
        </div>
      ),
    },
    { key: 'branch', header: t('pending.colBranch'), sortable: true, value: (item) => item.branch.name },
    { key: 'preacher', header: t('teachings.colPreacher'), sortable: true, visibleFrom: 'sm', value: (item) => fullName(item.preacher) },
    { key: 'duration', header: t('teachings.colDuration'), numeric: true, visibleFrom: 'md', value: (item) => item.media?.durationSec ?? null, render: (item) => formatDuration(item.media?.durationSec) },
    { key: 'updatedAt', header: t('pending.colSubmitted'), sortable: true, value: (item) => item.updatedAt, render: (item) => formatDateTime(item.updatedAt) },
  ];

  return (
    <>
      <PageHeader
        title={t('nav.pending')}
        description={
          org.requireContentApproval ? (
            t('pending.description')
          ) : (
            <>
              {t('pending.approvalOff')}{' '}
              <Anchor component={Link} to={`/o/${org.id}/settings`}>
                {t('pending.enableApproval')}
              </Anchor>
            </>
          )
        }
      />
      <DataTable
        columns={columns}
        data={pending.data}
        rowKey={(item) => item.id}
        unit={[t('teachings.unitOne'), t('teachings.unitOther')]}
        state={table}
        mode="client"
        loading={pending.isLoading}
        error={pending.error}
        onRetry={() => void pending.refetch()}
        search={{ placeholder: t('pending.searchPlaceholder'), text: (item) => `${item.title} ${item.branch.name} ${fullName(item.preacher)}` }}
        empty={{ icon: IconChecklist, title: t('pending.emptyTitle'), description: t('pending.emptyText') }}
        onRowClick={(item) => navigate(`/o/${org.id}/teachings/${item.id}`)}
        rowLabel={(item) => t('teachings.openRow', { title: item.title })}
        rowActions={(item) => [{ label: t('pending.openListen'), icon: IconExternalLink, onClick: () => navigate(`/o/${org.id}/teachings/${item.id}`) }]}
        bulkActions={[
          {
            label: t('pending.approvePublish'),
            icon: IconCheck,
            color: 'green',
            confirm: (rows) => t('pending.bulkConfirm', { count: rows.length }),
            onClick: async (rows) => {
              await runBulk(rows, (item) => api.post(`/teachings/${item.id}/approve`), {
                done: (n) => t('pending.bulkDone', { count: n }),
                label: (item) => item.title,
              });
              await queryClient.invalidateQueries({ queryKey: ['organizations', org.id] });
            },
          },
        ]}
      />
    </>
  );
}
