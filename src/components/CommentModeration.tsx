import { Anchor, Avatar, Badge, Button, Drawer, Group, Modal, Stack, Text, Textarea, Tooltip } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconEye, IconEyeOff, IconFlag, IconMessageCircle, IconPin, IconPinnedOff, IconTrash, IconX } from '@tabler/icons-react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '@/api/client';
import type {
  CommentModerationAction,
  CommentModerationFilter,
  CommentModerationPage,
  CommentReportReason,
  ModeratedComment,
} from '@/api/types';
import { DataTable, type DataTableColumn, FilterChips, useTableState } from '@/components/DataTable';
import { runBulk } from '@/utils/bulk';
import { formatDateTime, formatShortDate } from '@/utils/format';
import { commentReportReasonLabels } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';

/** Clé de cache commune aux listes de modération (back-office et Super Admin). */
export const COMMENTS_MODERATION_KEY = 'comments-moderation';

const tabLabels: Record<CommentModerationFilter, string> = {
  REPORTED: 'Signalés',
  VISIBLE: 'Visibles',
  HIDDEN: 'Masqués',
};

const emptyLabels: Record<CommentModerationFilter, string> = {
  REPORTED: 'Aucun signalement en attente.',
  VISIBLE: 'Aucun commentaire visible.',
  HIDDEN: 'Aucun commentaire masqué.',
};

const successLabels: Record<CommentModerationAction, string> = {
  hide: 'Commentaire masqué.',
  unhide: 'Commentaire réaffiché.',
  pin: 'Commentaire épinglé en tête de l’enseignement.',
  unpin: 'Commentaire désépinglé.',
  dismiss: 'Signalements ignorés : le commentaire reste visible.',
};

/**
 * Liste de modération des commentaires, en onglets Signalés / Visibles / Masqués.
 * `path` : /organizations/:orgId/comments (back-office) ou /admin/comments (Super Admin).
 * `teachingLink` : lien vers l'enseignement (fiche du back-office ou ministère côté Super Admin).
 */
export function CommentModeration({
  path,
  filters = {},
  teachingLink,
  showOrganization = false,
  tabs = ['REPORTED', 'VISIBLE', 'HIDDEN'],
}: {
  path: string;
  filters?: Record<string, string | undefined>;
  teachingLink: (c: ModeratedComment) => string;
  showOrganization?: boolean;
  tabs?: CommentModerationFilter[];
}) {
  const queryClient = useQueryClient();
  const table = useTableState({ defaultFilters: { status: tabs[0] as string } });
  const status = (tabs.includes(table.filters.status as CommentModerationFilter) ? table.filters.status : tabs[0]) as CommentModerationFilter;
  const [hiding, setHiding] = useState<ModeratedComment | null>(null);
  const [detail, setDetail] = useState<ModeratedComment | null>(null);

  const query = useQuery({
    queryKey: [COMMENTS_MODERATION_KEY, path, filters, status, table.debouncedSearch, table.page, table.limit],
    queryFn: () =>
      api.get<CommentModerationPage>(path, {
        ...filters,
        status,
        search: table.debouncedSearch || undefined,
        page: table.page,
        limit: table.limit,
      }),
    placeholderData: keepPreviousData,
  });
  // Ligne ouverte dans le panneau, à jour après une action
  const detailRow = detail ? (query.data?.items.find((c) => c.id === detail.id) ?? detail) : null;

  const refresh = () => queryClient.invalidateQueries({ queryKey: [COMMENTS_MODERATION_KEY] });

  const moderate = useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: CommentModerationAction; reason?: string }) =>
      api.patch<ModeratedComment>(`/comments/${id}/moderation`, { action, reason }),
    onSuccess: async (_c, v) => {
      notifySuccess(successLabels[v.action]);
      setHiding(null);
      if (v.action === 'hide' || v.action === 'unhide' || v.action === 'dismiss') setDetail(null);
      await refresh();
    },
    onError: notifyError,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/comments/${id}`),
    onSuccess: async () => {
      notifySuccess('Commentaire supprimé.');
      setDetail(null);
      await refresh();
    },
    onError: notifyError,
  });

  const confirmDelete = (c: ModeratedComment) =>
    modals.openConfirmModal({
      title: 'Supprimer ce commentaire ?',
      children: (
        <Text size="sm">
          Il disparaîtra de l’app. S’il a des réponses, elles restent visibles sous la mention « Commentaire supprimé ». Cette action est définitive.
        </Text>
      ),
      labels: { confirm: 'Supprimer', cancel: 'Annuler' },
      confirmProps: { color: 'red' },
      onConfirm: () => remove.mutate(c.id),
    });

  const confirmPin = (c: ModeratedComment) =>
    modals.openConfirmModal({
      title: 'Épingler ce commentaire ?',
      children: <Text size="sm">Il s’affichera en tête des commentaires de l’enseignement. Un éventuel autre commentaire épinglé sera désépinglé.</Text>,
      labels: { confirm: 'Épingler', cancel: 'Annuler' },
      onConfirm: () => moderate.mutate({ id: c.id, action: 'pin' }),
    });

  const confirmSimple = (c: ModeratedComment, action: 'unhide' | 'unpin' | 'dismiss') => {
    const texts = {
      unhide: { title: 'Réafficher ce commentaire ?', body: 'Il redeviendra visible dans l’app et ses signalements seront considérés comme traités.', confirm: 'Réafficher' },
      unpin: { title: 'Désépingler ce commentaire ?', body: 'Il reprendra sa place parmi les autres commentaires.', confirm: 'Désépingler' },
      dismiss: { title: 'Ignorer les signalements ?', body: 'Le commentaire reste visible et quitte la liste des signalements.', confirm: 'Ignorer' },
    }[action];
    modals.openConfirmModal({
      title: texts.title,
      children: <Text size="sm">{texts.body}</Text>,
      labels: { confirm: texts.confirm, cancel: 'Annuler' },
      onConfirm: () => moderate.mutate({ id: c.id, action }),
    });
  };

  const counts = query.data?.counts;

  const columns: DataTableColumn<ModeratedComment>[] = [
    {
      key: 'body',
      header: 'Commentaire',
      card: 'title',
      value: (c) => `${c.author.name} : ${c.body}`,
      render: (c) => (
        <Group gap="sm" wrap="nowrap" align="flex-start" style={{ minWidth: 0 }}>
          <Avatar src={c.author.avatarUrl} name={c.author.name} color="initials" radius="xl" size={34} />
          <Stack gap={2} style={{ minWidth: 0, maxWidth: 520 }}>
            <Group gap={6} wrap="wrap">
              <Text fw={600} size="sm">
                {c.author.name}
              </Text>
              {c.parentId && (
                <Badge size="xs" variant="light" color="gray">
                  Réponse
                </Badge>
              )}
              {c.isPinned && (
                <Badge size="xs" variant="light" color="blue" leftSection={<IconPin size={10} />}>
                  Épinglé
                </Badge>
              )}
            </Group>
            <Text size="sm" lineClamp={3} style={{ wordBreak: 'break-word' }}>
              {c.body}
            </Text>
            <Text size="xs" c="dimmed" lineClamp={1}>
              Sur « {c.teaching.title} »{showOrganization ? ` · ${c.organization.name}` : ''} · {c.branch.name}
            </Text>
          </Stack>
        </Group>
      ),
    },
    {
      key: 'reports',
      header: 'Signalements',
      numeric: true,
      value: (c) => c.reports.count,
      render: (c) =>
        c.reports.count > 0 ? (
          <Tooltip
            multiline
            w={240}
            label={(Object.entries(c.reports.reasons) as [CommentReportReason, number][])
              .filter(([, n]) => n > 0)
              .map(([r, n]) => `${commentReportReasonLabels[r]}${n > 1 ? ` × ${n}` : ''}`)
              .join(' · ')}
          >
            <Badge color="red" variant="light" leftSection={<IconFlag size={12} />}>
              {c.reports.count}
            </Badge>
          </Tooltip>
        ) : (
          '—'
        ),
    },
    { key: 'likes', header: 'J’aime', numeric: true, visibleFrom: 'lg', value: (c) => c.likeCount },
    { key: 'createdAt', header: 'Date', visibleFrom: 'sm', value: (c) => c.createdAt, render: (c) => formatShortDate(c.createdAt) },
  ];

  const bulk = (action: CommentModerationAction, rows: ModeratedComment[]) =>
    runBulk(rows, (c) => api.patch(`/comments/${c.id}/moderation`, { action }), {
      done: (n) => `${n} commentaire(s) traité(s).`,
      label: (c) => c.author.name,
    }).then(refresh);

  return (
    <>
      <Group mb="md">
        <FilterChips
          label="Onglet"
          value={status}
          onChange={(v) => table.setFilter('status', v)}
          options={tabs.map((t) => ({ value: t, label: tabLabels[t], count: counts?.[t] }))}
        />
      </Group>
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(c) => c.id}
        unit={['commentaire', 'commentaires']}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        search={{ placeholder: 'Rechercher dans les commentaires…' }}
        empty={{ icon: IconMessageCircle, title: emptyLabels[status], description: status === 'REPORTED' ? 'Bonne nouvelle : rien à vérifier pour le moment.' : undefined }}
        onRowClick={setDetail}
        rowLabel={(c) => `Ouvrir le commentaire de ${c.author.name}`}
        rowStyle={(c) => (c.status === 'HIDDEN' ? { opacity: 0.75 } : undefined)}
        rowActions={(c) => [
          { label: 'Voir et modérer', icon: IconEye, onClick: () => setDetail(c) },
          { label: 'Masquer', icon: IconEyeOff, hidden: c.status !== 'VISIBLE', onClick: () => setHiding(c) },
          { label: 'Réafficher', icon: IconEye, hidden: c.status === 'VISIBLE', onClick: () => confirmSimple(c, 'unhide') },
          { label: 'Ignorer les signalements', icon: IconX, hidden: !(c.status === 'VISIBLE' && c.reports.count > 0), onClick: () => confirmSimple(c, 'dismiss') },
          { label: 'Épingler', icon: IconPin, hidden: c.status !== 'VISIBLE' || Boolean(c.parentId) || c.isPinned, onClick: () => confirmPin(c) },
          { label: 'Désépingler', icon: IconPinnedOff, hidden: !c.isPinned, onClick: () => confirmSimple(c, 'unpin') },
          { label: 'Supprimer', icon: IconTrash, color: 'red', divider: true, onClick: () => confirmDelete(c) },
        ]}
        bulkActions={[
          ...(status !== 'HIDDEN'
            ? [
                {
                  label: 'Masquer',
                  icon: IconEyeOff,
                  color: 'orange',
                  confirm: (rows: ModeratedComment[]) => `${rows.length} commentaire(s) ne seront plus visibles dans l’app (réponses comprises).`,
                  onClick: (rows: ModeratedComment[]) => bulk('hide', rows.filter((c) => c.status === 'VISIBLE')),
                },
              ]
            : []),
          ...(status === 'REPORTED'
            ? [
                {
                  label: 'Ignorer les signalements',
                  icon: IconX,
                  confirm: (rows: ModeratedComment[]) => `${rows.length} commentaire(s) restent visibles et quittent la liste des signalements.`,
                  onClick: (rows: ModeratedComment[]) => bulk('dismiss', rows.filter((c) => c.status === 'VISIBLE')),
                },
              ]
            : []),
          ...(status === 'HIDDEN'
            ? [
                {
                  label: 'Réafficher',
                  icon: IconEye,
                  color: 'green',
                  confirm: (rows: ModeratedComment[]) => `${rows.length} commentaire(s) redeviendront visibles dans l’app.`,
                  onClick: (rows: ModeratedComment[]) => bulk('unhide', rows),
                },
              ]
            : []),
        ]}
      />

      <Drawer opened={detail !== null} onClose={() => setDetail(null)} position="right" size="lg" title={<Text fw={700}>Commentaire</Text>}>
        {detailRow && (
          <CommentRow
            comment={detailRow}
            teachingLink={teachingLink(detailRow)}
            showOrganization={showOrganization}
            busy={moderate.isPending || remove.isPending}
            onHide={() => setHiding(detailRow)}
            onUnhide={() => confirmSimple(detailRow, 'unhide')}
            onPin={() => confirmPin(detailRow)}
            onUnpin={() => confirmSimple(detailRow, 'unpin')}
            onDismiss={() => confirmSimple(detailRow, 'dismiss')}
            onDelete={() => confirmDelete(detailRow)}
          />
        )}
      </Drawer>

      <HideModal
        comment={hiding}
        loading={moderate.isPending}
        onClose={() => setHiding(null)}
        onConfirm={(reason) => hiding && moderate.mutate({ id: hiding.id, action: 'hide', reason })}
      />
    </>
  );
}

function CommentRow({
  comment: c,
  teachingLink,
  showOrganization,
  busy,
  onHide,
  onUnhide,
  onPin,
  onUnpin,
  onDismiss,
  onDelete,
}: {
  comment: ModeratedComment;
  teachingLink: string;
  showOrganization: boolean;
  busy: boolean;
  onHide: () => void;
  onUnhide: () => void;
  onPin: () => void;
  onUnpin: () => void;
  onDismiss: () => void;
  onDelete: () => void;
}) {
  const reasons = (Object.entries(c.reports.reasons) as [CommentReportReason, number][]).filter(([, n]) => n > 0);
  return (
    <Group align="flex-start" wrap="nowrap" gap="md" px="lg" py="md" style={{ borderBottom: '1px solid var(--app-border)' }}>
      <Avatar src={c.author.avatarUrl} name={c.author.name} color="initials" radius="xl" size={40} />
      <Stack gap={6} style={{ flex: 1, minWidth: 0 }}>
        <Group gap="xs" wrap="wrap">
          <Text fw={600} size="sm">
            {c.author.name}
          </Text>
          <Text size="xs" c="dimmed">
            {formatDateTime(c.createdAt)}
            {c.editedAt ? ' · modifié' : ''}
          </Text>
          {c.parentId && (
            <Badge size="xs" variant="light" color="gray">
              Réponse
            </Badge>
          )}
          {c.isPinned && (
            <Badge size="xs" variant="light" color="blue" leftSection={<IconPin size={10} />}>
              Épinglé
            </Badge>
          )}
          {c.status === 'HIDDEN' && (
            <Badge size="xs" variant="light" color="orange">
              Masqué
            </Badge>
          )}
        </Group>
        <Text size="xs" c="dimmed">
          Sur{' '}
          <Anchor component={Link} to={teachingLink} size="xs">
            {c.teaching.title}
          </Anchor>
          {showOrganization ? ` · ${c.organization.name}` : ''} · {c.branch.name}
        </Text>
        <Text size="sm" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {c.body}
        </Text>
        {c.status === 'HIDDEN' && c.hiddenReason && (
          <Text size="xs" c="orange.8">
            Motif : {c.hiddenReason}
          </Text>
        )}
        {c.reports.count > 0 && (
          <Stack gap={4}>
            <Group gap={6} wrap="wrap">
              <Badge size="sm" color="red" variant="light" leftSection={<IconFlag size={12} />}>
                {c.reports.count} signalement{c.reports.count > 1 ? 's' : ''}
              </Badge>
              {reasons.map(([reason, n]) => (
                <Badge key={reason} size="sm" color="gray" variant="outline">
                  {commentReportReasonLabels[reason]}
                  {n > 1 ? ` × ${n}` : ''}
                </Badge>
              ))}
            </Group>
            {c.reports.notes.map((note, i) => (
              <Text key={i} size="xs" c="dimmed" fs="italic">
                « {note} »
              </Text>
            ))}
          </Stack>
        )}
        <Group gap="xs" mt={4} wrap="wrap">
          {c.status === 'VISIBLE' ? (
            <Button size="xs" variant="light" color="orange" leftSection={<IconEyeOff size={14} />} onClick={onHide} disabled={busy}>
              Masquer
            </Button>
          ) : (
            <Button size="xs" variant="light" color="green" leftSection={<IconEye size={14} />} onClick={onUnhide} disabled={busy}>
              Réafficher
            </Button>
          )}
          {c.status === 'VISIBLE' && c.reports.count > 0 && (
            <Button size="xs" variant="default" leftSection={<IconX size={14} />} onClick={onDismiss} disabled={busy}>
              Ignorer les signalements
            </Button>
          )}
          {c.status === 'VISIBLE' &&
            !c.parentId &&
            (c.isPinned ? (
              <Button size="xs" variant="default" leftSection={<IconPinnedOff size={14} />} onClick={onUnpin} disabled={busy}>
                Désépingler
              </Button>
            ) : (
              <Tooltip label="Afficher en tête des commentaires de l’enseignement">
                <Button size="xs" variant="default" leftSection={<IconPin size={14} />} onClick={onPin} disabled={busy}>
                  Épingler
                </Button>
              </Tooltip>
            ))}
          <Button size="xs" variant="subtle" color="red" leftSection={<IconTrash size={14} />} onClick={onDelete} disabled={busy}>
            Supprimer
          </Button>
        </Group>
      </Stack>
    </Group>
  );
}

function HideModal({
  comment,
  loading,
  onClose,
  onConfirm,
}: {
  comment: ModeratedComment | null;
  loading: boolean;
  onClose: () => void;
  onConfirm: (reason?: string) => void;
}) {
  const [reason, setReason] = useState('');
  return (
    <Modal
      opened={Boolean(comment)}
      onClose={() => {
        setReason('');
        onClose();
      }}
      title="Masquer ce commentaire ?"
    >
      <Stack>
        <Text size="sm">Il ne sera plus visible dans l’app ; s’il s’agit d’un commentaire principal, ses réponses sont masquées avec lui. Vous pourrez le réafficher plus tard.</Text>
        <Textarea
          label="Motif (facultatif)"
          description="Visible uniquement par l’équipe de modération."
          maxLength={500}
          autosize
          minRows={2}
          value={reason}
          onChange={(e) => setReason(e.currentTarget.value)}
        />
        <Button
          color="orange"
          loading={loading}
          onClick={() => {
            onConfirm(reason.trim() || undefined);
            setReason('');
          }}
        >
          Masquer
        </Button>
      </Stack>
    </Modal>
  );
}
