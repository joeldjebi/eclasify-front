import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Drawer,
  Group,
  Modal,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { modals } from '@mantine/modals';
import {
  IconArrowsMove,
  IconCornerDownRight,
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
  IconSitemap,
  IconTrash,
  IconUsers,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/client';
import { useBranches } from '@/api/hooks';
import type { Branch, BranchRole, Member } from '@/api/types';
import { DataTable, type DataTableColumn, FilterChips, useTableState } from '@/components/DataTable';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { StatusBadge } from '@/components/StatusBadge';
import { PageHeader } from '@/components/PageHeader';
import { PhoneInput } from '@/components/PhoneInput';
import { useT } from '@/i18n';
import { useOrg } from '@/layouts/OrgContext';
import { UserAvatar } from '@/components/UserAvatar';
import { fullName } from '@/utils/format';
import { roleLabels } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';
import { type BranchNode, buildTree, flattenTree, subtreeIds } from '@/utils/tree';

type BranchModal =
  | { type: 'create'; parentId: string }
  | { type: 'edit'; branch: BranchNode }
  | { type: 'move'; branch: BranchNode }
  | null;

export function BranchesPage() {
  const { org } = useOrg();
  const { t } = useT();
  const queryClient = useQueryClient();
  const branches = useBranches(org.id);
  const [modal, setModal] = useState<BranchModal>(null);
  const [membersOf, setMembersOf] = useState<Branch | null>(null);
  const table = useTableState({ defaultFilters: { state: '' } });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['organizations', org.id] });

  const setActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => api.patch(`/branches/${id}`, { isActive }),
    onSuccess: async (_d, v) => {
      notifySuccess(v.isActive ? t('branches.reactivated') : t('branches.deactivated'));
      await refresh();
    },
    onError: notifyError,
  });

  const tree = flattenTree(buildTree(branches.data ?? []));
  const rows = tree.filter((b) => !table.filters.state || (table.filters.state === 'active') === b.isActive);

  const confirmDeactivate = (node: BranchNode) =>
    modals.openConfirmModal({
      title: t('branches.deactivateTitle', { name: node.name }),
      children: <Text size="sm">{t('branches.deactivateBody')}</Text>,
      labels: { confirm: t('branches.deactivate'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () => setActive.mutate({ id: node.id, isActive: false }),
    });

  const columns: DataTableColumn<BranchNode>[] = [
    {
      key: 'name',
      header: t('branches.picker'),
      card: 'title',
      value: (b) => b.name,
      render: (b) => (
        <Group gap={6} wrap="nowrap" pl={table.debouncedSearch ? 0 : b.depth * 24}>
          {b.depth > 0 && !table.debouncedSearch && <IconCornerDownRight size={16} color="var(--app-text-secondary)" />}
          <Text fw={600}>{b.name}</Text>
          {b.parentId === null && (
            <Badge size="xs" variant="light">
              {t('branches.mainChurch')}
            </Badge>
          )}
        </Group>
      ),
    },
    { key: 'city', header: t('branches.city'), value: (b) => b.city },
    { key: 'members', header: t('branches.team'), numeric: true, value: (b) => b._count.roles },
    { key: 'children', header: t('branches.subBranches'), numeric: true, visibleFrom: 'sm', value: (b) => b._count.children },
    {
      key: 'status',
      header: t('branches.status'),
      value: (b) => (b.isActive ? t('branches.active') : t('branches.inactive')),
      render: (b) => <StatusBadge value={b.isActive ? { label: t('branches.active'), color: 'green' } : { label: t('branches.inactive'), color: 'gray' }} dot />,
    },
  ];

  return (
    <>
      <PageHeader
        title={t('branches.title')}
        description={t('branches.description')}
        actions={
          org.isOrgAdmin && (
            <Button size="md" leftSection={<IconPlus size={18} />} onClick={() => setModal({ type: 'create', parentId: org.mainBranchId })}>
              {t('branches.new')}
            </Button>
          )
        }
      />
      <DataTable
        columns={columns}
        data={branches.data ? rows : undefined}
        rowKey={(b) => b.id}
        unit={[t('branches.unitOne'), t('branches.unitOther')]}
        state={table}
        mode="client"
        loading={branches.isLoading}
        error={branches.error}
        onRetry={() => void branches.refetch()}
        search={{ placeholder: t('branches.searchPlaceholder'), text: (b) => `${b.name} ${b.city ?? ''}` }}
        filters={
          <FilterChips
            label={t('branches.status')}
            value={table.filters.state}
            onChange={(v) => table.setFilter('state', v)}
            options={[
              { value: '', label: t('branches.filterAll') },
              { value: 'active', label: t('branches.filterActive') },
              { value: 'inactive', label: t('branches.filterInactive') },
            ]}
          />
        }
        empty={{ icon: IconSitemap, title: t('branches.emptyTitle'), description: t('branches.emptyDescription') }}
        onRowClick={(b) => setMembersOf(b)}
        rowLabel={(b) => t('branches.viewTeam', { name: b.name })}
        rowStyle={(b) => (b.isActive ? undefined : { opacity: 0.6 })}
        rowActions={(node) => [
          { label: t('branches.team'), icon: IconUsers, onClick: () => setMembersOf(node) },
          { label: t('branches.addSub'), icon: IconPlus, hidden: !org.isOrgAdmin || !node.isActive, onClick: () => setModal({ type: 'create', parentId: node.id }) },
          { label: t('common.edit'), icon: IconPencil, hidden: !org.isOrgAdmin, onClick: () => setModal({ type: 'edit', branch: node }) },
          { label: t('branches.move'), icon: IconArrowsMove, hidden: !org.isOrgAdmin || node.parentId === null, onClick: () => setModal({ type: 'move', branch: node }) },
          {
            label: t('branches.deactivate'),
            icon: IconPlayerPause,
            color: 'red',
            divider: true,
            hidden: !org.isOrgAdmin || node.parentId === null || !node.isActive,
            onClick: () => confirmDeactivate(node),
          },
          {
            label: t('branches.reactivate'),
            icon: IconPlayerPlay,
            hidden: !org.isOrgAdmin || node.parentId === null || node.isActive,
            onClick: () => setActive.mutate({ id: node.id, isActive: true }),
          },
        ]}
        exportName={t('branches.exportName')}
        minWidth={640}
      />

      <BranchFormModal modal={modal} onClose={() => setModal(null)} branches={branches.data ?? []} onSaved={refresh} />
      <MembersDrawer branch={membersOf} onClose={() => setMembersOf(null)} onChanged={refresh} />
    </>
  );
}

function BranchFormModal({
  modal,
  onClose,
  branches,
  onSaved,
}: {
  modal: BranchModal;
  onClose: () => void;
  branches: Branch[];
  onSaved: () => Promise<unknown>;
}) {
  const { org } = useOrg();
  const { t } = useT();
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [parentId, setParentId] = useState<string | null>(null);
  const [openedFor, setOpenedFor] = useState<BranchModal>(null);

  // Réinitialise le formulaire à chaque ouverture
  if (modal !== openedFor) {
    setOpenedFor(modal);
    if (modal?.type === 'edit') {
      setName(modal.branch.name);
      setCity(modal.branch.city ?? '');
    } else {
      setName('');
      setCity('');
    }
    setParentId(modal?.type === 'move' ? modal.branch.parentId : null);
  }

  const save = useMutation({
    mutationFn: () => {
      if (modal?.type === 'create')
        return api.post(`/organizations/${org.id}/branches`, { name: name.trim(), city: city.trim() || undefined, parentId: modal.parentId });
      if (modal?.type === 'edit') return api.patch(`/branches/${modal.branch.id}`, { name: name.trim(), city: city.trim() || undefined });
      if (modal?.type === 'move') return api.patch(`/branches/${modal.branch.id}`, { parentId });
      return Promise.resolve();
    },
    onSuccess: async () => {
      notifySuccess(t('branches.saved'));
      onClose();
      await onSaved();
    },
    onError: notifyError,
  });

  // Destinations possibles d'un déplacement : ni la branche elle-même, ni ses sous-branches
  const tree = flattenTree(buildTree(branches));
  const excluded = modal?.type === 'move' ? subtreeIds(tree.find((b) => b.id === modal.branch.id)!) : [];
  const parentOptions = tree
    .filter((b) => b.isActive && !excluded.includes(b.id))
    .map((b) => ({ value: b.id, label: `${'— '.repeat(b.depth)}${b.name}` }));

  const parentName = modal?.type === 'create' ? branches.find((b) => b.id === modal.parentId)?.name : undefined;
  const title =
    modal?.type === 'create'
      ? t('branches.newUnder', { name: parentName ?? '' })
      : modal?.type === 'edit'
        ? t('branches.editTitle')
        : t('branches.moveTitle', { name: modal?.branch.name ?? '' });

  return (
    <Modal opened={modal !== null} onClose={onClose} title={title}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Stack>
          {modal?.type === 'move' ? (
            <Select label={t('branches.newParent')} data={parentOptions} value={parentId} onChange={setParentId} allowDeselect={false} />
          ) : (
            <>
              <TextInput label={t('branches.name')} required value={name} onChange={(e) => setName(e.currentTarget.value)} placeholder={t('branches.namePlaceholder')} />
              <TextInput label={t('branches.city')} value={city} onChange={(e) => setCity(e.currentTarget.value)} />
            </>
          )}
          <Button type="submit" loading={save.isPending} disabled={modal?.type !== 'move' && name.trim().length < 2}>
            {t('common.save')}
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}

function MembersDrawer({ branch, onClose, onChanged }: { branch: Branch | null; onClose: () => void; onChanged: () => Promise<unknown> }) {
  const { org } = useOrg();
  const { t } = useT();
  const queryClient = useQueryClient();
  const isMain = branch?.parentId === null;
  const members = useQuery({
    queryKey: ['branches', branch?.id, 'members'],
    queryFn: () => api.get<Member[]>(`/branches/${branch!.id}/members`),
    enabled: Boolean(branch),
  });

  const roles: BranchRole[] = [
    ...(isMain && org.isOrgAdmin ? (['ORG_ADMIN'] as BranchRole[]) : []),
    'BRANCH_ADMIN',
    'PREACHER',
    'TREASURER',
    'PRAYER_TEAM',
  ];
  const form = useForm({
    initialValues: { country: org.country.iso2, phone: '', role: 'PREACHER' as BranchRole, firstName: '', lastName: '' },
    validate: { phone: (v) => (v.replace(/\D/g, '').length >= 6 ? null : t('branches.phoneRequired')) },
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['branches', branch?.id, 'members'] });
    await onChanged();
  };

  const add = useMutation({
    mutationFn: (v: typeof form.values) =>
      api.post(`/branches/${branch!.id}/members`, {
        ...v,
        firstName: v.firstName.trim() || undefined,
        lastName: v.lastName.trim() || undefined,
      }),
    onSuccess: async () => {
      notifySuccess(t('branches.memberAdded'));
      form.reset();
      await refresh();
    },
    onError: notifyError,
  });

  const remove = useMutation({
    mutationFn: (m: Member) => api.delete(`/branches/${branch!.id}/members/${m.id}`),
    onSuccess: async () => {
      notifySuccess(t('branches.roleRemoved'));
      await refresh();
    },
    onError: notifyError,
  });

  return (
    <Drawer opened={branch !== null} onClose={onClose} position="right" size="lg" title={<Text fw={700}>{t('branches.teamOf', { name: branch?.name ?? '' })}</Text>}>
      {members.isLoading ? (
        <LoadingState />
      ) : members.error ? (
        <ErrorState error={members.error} />
      ) : (
        <Table mb="xl">
          <Table.Tbody>
            {members.data?.length === 0 && (
              <Table.Tr>
                <Table.Td c="dimmed">{t('branches.noMembers')}</Table.Td>
              </Table.Tr>
            )}
            {members.data?.map((m) => (
              <Table.Tr key={m.id}>
                <Table.Td>
                  <Group gap="sm" wrap="nowrap">
                    <UserAvatar user={m.user} size={32} />
                    <div style={{ minWidth: 0 }}>
                      <Text fw={500} size="sm">
                        {fullName(m.user)}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {m.user.phone ?? m.user.email}
                      </Text>
                    </div>
                  </Group>
                </Table.Td>
                <Table.Td>
                  <Badge variant="light">{roleLabels[m.role]}</Badge>
                </Table.Td>
                <Table.Td w={40}>
                  <ActionIcon
                    color="red"
                    variant="subtle"
                    aria-label={t('common.remove')}
                    onClick={() =>
                      modals.openConfirmModal({
                        title: t('branches.removeRoleTitle'),
                        children: (
                          <Text size="sm">
                            {t('branches.removeRoleBody', { name: fullName(m.user), role: roleLabels[m.role], branch: branch?.name ?? '' })}
                          </Text>
                        ),
                        labels: { confirm: t('common.remove'), cancel: t('common.cancel') },
                        confirmProps: { color: 'red' },
                        onConfirm: () => remove.mutate(m),
                      })
                    }
                  >
                    <IconTrash size={16} />
                  </ActionIcon>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}

      <Card withBorder radius="md">
        <Text fw={600} mb="sm">
          {t('team.addMember')}
        </Text>
        <form onSubmit={form.onSubmit((v) => add.mutate(v))}>
          <Stack>
            <PhoneInput
              country={form.values.country}
              phone={form.values.phone}
              onCountryChange={(v) => form.setFieldValue('country', v)}
              onPhoneChange={(v) => form.setFieldValue('phone', v)}
              error={form.errors.phone as string | undefined}
            />
            <Group grow>
              <TextInput label={t('auth.register.firstName')} {...form.getInputProps('firstName')} />
              <TextInput label={t('auth.register.lastName')} {...form.getInputProps('lastName')} />
            </Group>
            <Select label={t('team.role')} data={roles.map((r) => ({ value: r, label: roleLabels[r] }))} allowDeselect={false} {...form.getInputProps('role')} />
            <Button type="submit" loading={add.isPending}>
              {t('common.add')}
            </Button>
          </Stack>
        </form>
      </Card>
    </Drawer>
  );
}
