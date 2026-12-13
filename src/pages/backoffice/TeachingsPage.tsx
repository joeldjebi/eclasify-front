import { Button, Group, SegmentedControl, Table, Text, Tooltip } from '@mantine/core';
import { IconMicrophone, IconMovie, IconPlus } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '@/api/client';
import type { Paginated, Teaching, TeachingStatus } from '@/api/types';
import { BranchPicker } from '@/components/BranchPicker';
import { coverSourceLabels, lacksOwnImage } from '@/utils/covers';
import { ItemIcon } from '@/components/ItemIcon';
import { ListCard } from '@/components/ListCard';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { useSelectedBranch } from '@/components/useSelectedBranch';
import { useOrg } from '@/layouts/OrgContext';
import { formatDate, formatDuration, fullName } from '@/utils/format';
import { teachingStatusLabels } from '@/utils/labels';

const LIMIT = 20;

export function TeachingsPage() {
  const { org } = useOrg();
  const navigate = useNavigate();
  const { branchId, select } = useSelectedBranch();
  const [status, setStatus] = useState<TeachingStatus | 'ALL'>('ALL');
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['branches', branchId, 'teachings', status, page],
    queryFn: () =>
      api.get<Paginated<Teaching>>(`/branches/${branchId}/teachings`, {
        status: status === 'ALL' ? undefined : status,
        page,
        limit: LIMIT,
      }),
    enabled: Boolean(branchId),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Enseignements"
        actions={
          <Button component={Link} to={`/o/${org.id}/teachings/new?branch=${branchId ?? ''}`} leftSection={<IconPlus size={18} />}>
            Nouvel enseignement
          </Button>
        }
      />
      <Group justify="space-between" align="flex-end" mb="md" wrap="wrap">
        <SegmentedControl
          value={status}
          onChange={(v) => {
            setStatus(v as TeachingStatus | 'ALL');
            setPage(1);
          }}
          data={[
            { value: 'ALL', label: 'Tous' },
            { value: 'PUBLISHED', label: 'Publiés' },
            { value: 'DRAFT', label: 'Brouillons' },
            { value: 'PENDING_APPROVAL', label: 'En attente' },
            { value: 'ARCHIVED', label: 'Archivés' },
          ]}
        />
        <BranchPicker
          value={branchId}
          onChange={(id) => {
            select(id);
            setPage(1);
          }}
        />
      </Group>

      {query.isLoading || !branchId ? (
        <LoadingState />
      ) : query.error || !query.data ? (
        <ErrorState error={query.error} />
      ) : (
        <ListCard total={query.data.total} page={page} limit={LIMIT} onPageChange={setPage} unit="enseignement(s)">
          {query.data.items.length === 0 ? (
            <Text c="dimmed" ta="center" py={48}>
              Aucun enseignement pour le moment.
            </Text>
          ) : (
            <Table highlightOnHover>
              <Table.Tbody>
                {query.data.items.map((t) => (
                  <Table.Tr key={t.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/o/${org.id}/teachings/${t.id}`)}>
                    <Table.Td>
                      <Group gap="md" wrap="nowrap">
                        {t.coverUrl ? (
                          <img src={t.coverUrl} alt="" width={46} height={46} style={{ borderRadius: 12, objectFit: 'cover', flexShrink: 0 }} />
                        ) : (
                          <ItemIcon icon={t.media?.kind === 'VIDEO' ? IconMovie : IconMicrophone} color={t.status === 'PUBLISHED' ? 'blue' : 'gray'} />
                        )}
                        <div>
                          <Group gap={8} wrap="nowrap">
                            <Text fw={600}>{t.title}</Text>
                            {lacksOwnImage(t.coverSource) && (
                              <Tooltip
                                multiline
                                w={260}
                                label={`Ajoutez une image pour être plus visible. Image utilisée pour l’instant : ${coverSourceLabels[t.coverSource ?? 'none']}.`}
                              >
                                <span>
                                  <StatusBadge value={{ label: 'Sans image', color: 'gray' }} />
                                </span>
                              </Tooltip>
                            )}
                          </Group>
                          <Text size="sm" c="dimmed">
                            {t.series ? `${t.series.title}${t.episodeNumber ? ` · épisode ${t.episodeNumber}` : ''}` : 'Hors série'}
                          </Text>
                        </div>
                      </Group>
                    </Table.Td>
                    <Table.Td visibleFrom="md">
                      <Text>{fullName(t.preacher)}</Text>
                      <Text size="sm" c="dimmed">
                        {t.branch.name}
                      </Text>
                    </Table.Td>
                    <Table.Td visibleFrom="sm">
                      <Text>{t.publishedAt ? formatDate(t.publishedAt) : '—'}</Text>
                      <Text size="sm" c="dimmed">
                        {formatDuration(t.media?.durationSec)}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <StatusBadge value={teachingStatusLabels[t.status]} dot />
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
        </ListCard>
      )}
    </>
  );
}
