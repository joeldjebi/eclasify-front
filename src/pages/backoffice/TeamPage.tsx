import { Badge, Button, Group, Modal, Select, Stack, Text, Textarea, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconPencil, IconUserPlus, IconUsers } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Navigate } from 'react-router';
import { api } from '@/api/client';
import { useBranches } from '@/api/hooks';
import type { BranchRole, OrgPreacher } from '@/api/types';
import { DataTable, type DataTableColumn, FilterChips, useTableState } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { PhoneInput } from '@/components/PhoneInput';
import { UserAvatar } from '@/components/UserAvatar';
import { useT } from '@/i18n';
import { useOrg } from '@/layouts/OrgContext';
import { roleLabels } from '@/utils/labels';
import { formatNumber } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';
import { branchOptions } from '@/utils/tree';

const DEFAULT_FILTERS = { role: '' };

/**
 * Équipe et prédicateurs (administrateur) : toute l'équipe du ministère, ses rôles par branche,
 * et la présentation publique (titre, bio) affichée sur la page Pasteur de l'application.
 */
export function TeamPage() {
  const { org } = useOrg();
  const { t } = useT();
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS, defaultSort: { key: 'name', direction: 'asc' } });
  const [editing, setEditing] = useState<OrgPreacher | null>(null);
  const [inviting, setInviting] = useState(false);
  const team = useQuery({
    queryKey: ['organizations', org.id, 'preachers'],
    queryFn: () => api.get<OrgPreacher[]>(`/organizations/${org.id}/preachers`),
    enabled: org.isOrgAdmin,
  });

  if (!org.isOrgAdmin) return <Navigate to={`/o/${org.id}`} replace />;

  const rows = (team.data ?? []).filter((p) => !table.filters.role || p.roles.some((r) => r.role === table.filters.role));
  const count = (role: BranchRole) => (team.data ?? []).filter((p) => p.roles.some((r) => r.role === role)).length;

  const columns: DataTableColumn<OrgPreacher>[] = [
    {
      key: 'name',
      header: t('team.colMember'),
      sortable: true,
      card: 'title',
      value: (p) => p.name,
      render: (p) => (
        <Group gap="sm" wrap="nowrap">
          <UserAvatar user={p} size={38} />
          <div style={{ minWidth: 0 }}>
            <Text fw={600} truncate>
              {p.name}
            </Text>
            <Text size="xs" c={p.title ? 'dimmed' : 'orange.8'}>
              {p.title ?? t('team.noTitle')}
            </Text>
          </div>
        </Group>
      ),
    },
    {
      key: 'roles',
      header: t('team.colRoles'),
      value: (p) => p.roles.map((r) => `${roleLabels[r.role]} (${r.branch.name})`).join(', '),
      render: (p) => (
        <Group gap={4}>
          {p.roles.map((r) => (
            <Badge key={`${r.role}-${r.branch.id}`} variant="light" color={r.role === 'ORG_ADMIN' ? 'blue' : 'gray'} tt="none" fw={500}>
              {roleLabels[r.role]} · {r.branch.name}
            </Badge>
          ))}
        </Group>
      ),
    },
    {
      key: 'bio',
      header: t('team.colBio'),
      visibleFrom: 'md',
      value: (p) => p.bio,
      render: (p) =>
        p.bio ? (
          <Text size="sm" lineClamp={2} maw={360}>
            {p.bio}
          </Text>
        ) : (
          <Text size="sm" c="dimmed">
            {t('team.toComplete')}
          </Text>
        ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('team.title')}
        description={t('team.description')}
        actions={
          <Button size="md" leftSection={<IconUserPlus size={18} />} onClick={() => setInviting(true)}>
            {t('team.addMember')}
          </Button>
        }
      />
      <Group mb="md">
        <FilterChips
          label={t('team.role')}
          value={table.filters.role}
          onChange={(v) => table.setFilter('role', v)}
          options={[
            { value: '', label: t('common.all'), count: team.data?.length },
            ...(['ORG_ADMIN', 'BRANCH_ADMIN', 'PREACHER', 'TREASURER', 'PRAYER_TEAM'] as BranchRole[]).map((r) => ({ value: r, label: roleLabels[r], count: team.data ? count(r) : undefined })),
          ]}
        />
      </Group>
      <DataTable
        columns={columns}
        data={team.data ? rows : undefined}
        rowKey={(p) => p.id}
        unit={[t('team.unitOne'), t('team.unitOther')]}
        state={table}
        mode="client"
        loading={team.isLoading}
        error={team.error}
        onRetry={() => void team.refetch()}
        search={{ placeholder: t('team.searchPlaceholder'), text: (p) => `${p.name} ${p.title ?? ''}` }}
        empty={{
          icon: IconUsers,
          title: t('team.emptyTitle'),
          description: t('team.emptyDescription'),
          action: (
            <Button leftSection={<IconUserPlus size={16} />} onClick={() => setInviting(true)}>
              {t('team.addMember')}
            </Button>
          ),
        }}
        onRowClick={setEditing}
        rowLabel={(p) => t('team.editRowLabel', { name: p.name })}
        rowActions={(p) => [{ label: t('team.editAction'), icon: IconPencil, onClick: () => setEditing(p) }]}
        exportName={t('team.exportName')}
      />
      <Text size="xs" c="dimmed" mt="sm">
        {t('team.removeRoleHint')}
      </Text>
      <PreacherModal orgId={org.id} preacher={editing} onClose={() => setEditing(null)} />
      <InviteModal opened={inviting} onClose={() => setInviting(false)} />
    </>
  );
}

function PreacherModal({ orgId, preacher, onClose }: { orgId: string; preacher: OrgPreacher | null; onClose: () => void }) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const form = useForm({ initialValues: { preacherTitle: '', bio: '' } });
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  if (preacher && preacher.id !== openedFor) {
    setOpenedFor(preacher.id);
    form.setValues({ preacherTitle: preacher.title ?? '', bio: preacher.bio ?? '' });
  }
  const save = useMutation({
    mutationFn: (v: typeof form.values) =>
      api.patch(`/organizations/${orgId}/preachers/${preacher!.id}`, { preacherTitle: v.preacherTitle.trim() || null, bio: v.bio.trim() || null }),
    onSuccess: async () => {
      notifySuccess(t('profile.preacher.saved'));
      setOpenedFor(null);
      onClose();
      await queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'preachers'] });
    },
    onError: notifyError,
  });
  return (
    <Modal
      opened={preacher !== null}
      onClose={() => {
        setOpenedFor(null);
        onClose();
      }}
      title={<Text fw={700}>{preacher?.name}</Text>}
      size="lg"
    >
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput
            label={t('team.publicTitle')}
            description={t('team.publicTitleHelp')}
            placeholder={t('team.publicTitlePlaceholder')}
            maxLength={80}
            size="md"
            {...form.getInputProps('preacherTitle')}
          />
          <Textarea
            label={t('team.colBio')}
            description={t('team.bioHelp')}
            autosize
            minRows={4}
            maxLength={1000}
            size="md"
            {...form.getInputProps('bio')}
          />
          <Text size="xs" c="dimmed" ta="right">
            {t('team.bioCount', { length: formatNumber(form.values.bio.length), max: formatNumber(1000) })}
          </Text>
          <Button type="submit" size="md" loading={save.isPending}>
            {t('common.save')}
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}

/** Ajouter un membre à une branche par son numéro de téléphone. */
function InviteModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { org } = useOrg();
  const { t } = useT();
  const queryClient = useQueryClient();
  const branches = useBranches(org.id);
  const form = useForm({
    initialValues: { branchId: org.mainBranchId, country: org.country.iso2, phone: '', role: 'PREACHER' as BranchRole, firstName: '', lastName: '' },
    validate: {
      phone: (v) => (v.replace(/\D/g, '').length >= 6 ? null : t('team.phoneRequired')),
      role: (v, values) => (v === 'ORG_ADMIN' && values.branchId !== org.mainBranchId ? t('team.adminOnMain') : null),
    },
  });
  const add = useMutation({
    mutationFn: ({ branchId, ...v }: typeof form.values) =>
      api.post(`/branches/${branchId}/members`, { ...v, firstName: v.firstName.trim() || undefined, lastName: v.lastName.trim() || undefined }),
    onSuccess: async () => {
      notifySuccess(t('team.added'));
      form.reset();
      onClose();
      await queryClient.invalidateQueries({ queryKey: ['organizations', org.id] });
      await queryClient.invalidateQueries({ queryKey: ['branches'] });
    },
    onError: notifyError,
  });
  const roles: BranchRole[] = [...(form.values.branchId === org.mainBranchId ? (['ORG_ADMIN'] as BranchRole[]) : []), 'BRANCH_ADMIN', 'PREACHER', 'TREASURER', 'PRAYER_TEAM'];
  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>{t('team.addMember')}</Text>} size="lg">
      <form onSubmit={form.onSubmit((v) => add.mutate(v))}>
        <Stack>
          <Select label={t('branches.picker')} size="md" data={branchOptions((branches.data ?? []).filter((b) => b.isActive))} allowDeselect={false} {...form.getInputProps('branchId')} />
          <PhoneInput
            country={form.values.country}
            phone={form.values.phone}
            onCountryChange={(v) => form.setFieldValue('country', v)}
            onPhoneChange={(v) => form.setFieldValue('phone', v)}
            error={form.errors.phone as string | undefined}
          />
          <Group grow>
            <TextInput label={t('auth.register.firstName')} size="md" {...form.getInputProps('firstName')} />
            <TextInput label={t('auth.register.lastName')} size="md" {...form.getInputProps('lastName')} />
          </Group>
          <Select
            label={t('team.role')}
            size="md"
            data={roles.map((r) => ({ value: r, label: roleLabels[r] }))}
            allowDeselect={false}
            description={t('team.roleHelp')}
            {...form.getInputProps('role')}
          />
          <Button type="submit" size="md" loading={add.isPending}>
            {t('common.add')}
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}
