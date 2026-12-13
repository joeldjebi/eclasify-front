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
import { useOrg } from '@/layouts/OrgContext';
import { roleLabels } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';
import { branchOptions } from '@/utils/tree';

const DEFAULT_FILTERS = { role: '' };

/**
 * Équipe et prédicateurs (administrateur) : toute l'équipe du ministère, ses rôles par branche,
 * et la présentation publique (titre, bio) affichée sur la page Pasteur de l'application.
 */
export function TeamPage() {
  const { org } = useOrg();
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
      header: 'Membre',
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
              {p.title ?? 'Pas de titre public'}
            </Text>
          </div>
        </Group>
      ),
    },
    {
      key: 'roles',
      header: 'Rôles',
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
      header: 'Présentation',
      visibleFrom: 'md',
      value: (p) => p.bio,
      render: (p) =>
        p.bio ? (
          <Text size="sm" lineClamp={2} maw={360}>
            {p.bio}
          </Text>
        ) : (
          <Text size="sm" c="dimmed">
            À compléter
          </Text>
        ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Équipe et prédicateurs"
        description="Toute votre équipe et la présentation de chaque prédicateur sur sa page dans l’application."
        actions={
          <Button size="md" leftSection={<IconUserPlus size={18} />} onClick={() => setInviting(true)}>
            Ajouter un membre
          </Button>
        }
      />
      <Group mb="md">
        <FilterChips
          label="Rôle"
          value={table.filters.role}
          onChange={(v) => table.setFilter('role', v)}
          options={[
            { value: '', label: 'Tous', count: team.data?.length },
            ...(['ORG_ADMIN', 'BRANCH_ADMIN', 'PREACHER', 'TREASURER'] as BranchRole[]).map((r) => ({ value: r, label: roleLabels[r], count: team.data ? count(r) : undefined })),
          ]}
        />
      </Group>
      <DataTable
        columns={columns}
        data={team.data ? rows : undefined}
        rowKey={(p) => p.id}
        unit={['membre', 'membres']}
        state={table}
        mode="client"
        loading={team.isLoading}
        error={team.error}
        onRetry={() => void team.refetch()}
        search={{ placeholder: 'Rechercher un membre…', text: (p) => `${p.name} ${p.title ?? ''}` }}
        empty={{
          icon: IconUsers,
          title: 'Votre équipe est vide',
          description: 'Ajoutez vos pasteurs, responsables et prédicateurs avec leur numéro de téléphone : ils se connecteront avec un code reçu par SMS.',
          action: (
            <Button leftSection={<IconUserPlus size={16} />} onClick={() => setInviting(true)}>
              Ajouter un membre
            </Button>
          ),
        }}
        onRowClick={setEditing}
        rowLabel={(p) => `Modifier la présentation de ${p.name}`}
        rowActions={(p) => [{ label: 'Modifier le titre et la bio', icon: IconPencil, onClick: () => setEditing(p) }]}
        exportName="equipe"
      />
      <Text size="xs" c="dimmed" mt="sm">
        Pour retirer un rôle, ouvrez « Branches et équipes » puis l’équipe de la branche concernée.
      </Text>
      <PreacherModal orgId={org.id} preacher={editing} onClose={() => setEditing(null)} />
      <InviteModal opened={inviting} onClose={() => setInviting(false)} />
    </>
  );
}

function PreacherModal({ orgId, preacher, onClose }: { orgId: string; preacher: OrgPreacher | null; onClose: () => void }) {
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
      notifySuccess('Présentation enregistrée.');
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
            label="Titre public"
            description="Affiché sous son nom dans l’application."
            placeholder="Ex : Pasteur principal, Évangéliste, Diacre"
            maxLength={80}
            size="md"
            {...form.getInputProps('preacherTitle')}
          />
          <Textarea
            label="Présentation"
            description="Quelques phrases sur son ministère, affichées sur sa page Pasteur (1 000 caractères au maximum)."
            autosize
            minRows={4}
            maxLength={1000}
            size="md"
            {...form.getInputProps('bio')}
          />
          <Text size="xs" c="dimmed" ta="right">
            {form.values.bio.length} / 1 000
          </Text>
          <Button type="submit" size="md" loading={save.isPending}>
            Enregistrer
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}

/** Ajouter un membre à une branche par son numéro de téléphone. */
function InviteModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { org } = useOrg();
  const queryClient = useQueryClient();
  const branches = useBranches(org.id);
  const form = useForm({
    initialValues: { branchId: org.mainBranchId, country: org.country.iso2, phone: '', role: 'PREACHER' as BranchRole, firstName: '', lastName: '' },
    validate: {
      phone: (v) => (v.replace(/\D/g, '').length >= 6 ? null : 'Indiquez le numéro de téléphone.'),
      role: (v, values) => (v === 'ORG_ADMIN' && values.branchId !== org.mainBranchId ? 'Un administrateur se nomme sur l’église mère.' : null),
    },
  });
  const add = useMutation({
    mutationFn: ({ branchId, ...v }: typeof form.values) =>
      api.post(`/branches/${branchId}/members`, { ...v, firstName: v.firstName.trim() || undefined, lastName: v.lastName.trim() || undefined }),
    onSuccess: async () => {
      notifySuccess('Membre ajouté : il se connecte avec son numéro et un code reçu par SMS.');
      form.reset();
      onClose();
      await queryClient.invalidateQueries({ queryKey: ['organizations', org.id] });
      await queryClient.invalidateQueries({ queryKey: ['branches'] });
    },
    onError: notifyError,
  });
  const roles: BranchRole[] = [...(form.values.branchId === org.mainBranchId ? (['ORG_ADMIN'] as BranchRole[]) : []), 'BRANCH_ADMIN', 'PREACHER', 'TREASURER'];
  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>Ajouter un membre</Text>} size="lg">
      <form onSubmit={form.onSubmit((v) => add.mutate(v))}>
        <Stack>
          <Select label="Branche" size="md" data={branchOptions((branches.data ?? []).filter((b) => b.isActive))} allowDeselect={false} {...form.getInputProps('branchId')} />
          <PhoneInput
            country={form.values.country}
            phone={form.values.phone}
            onCountryChange={(v) => form.setFieldValue('country', v)}
            onPhoneChange={(v) => form.setFieldValue('phone', v)}
            error={form.errors.phone as string | undefined}
          />
          <Group grow>
            <TextInput label="Prénom" size="md" {...form.getInputProps('firstName')} />
            <TextInput label="Nom" size="md" {...form.getInputProps('lastName')} />
          </Group>
          <Select
            label="Rôle"
            size="md"
            data={roles.map((r) => ({ value: r, label: roleLabels[r] }))}
            allowDeselect={false}
            description="Un rôle donné sur une branche vaut aussi pour ses sous-branches."
            {...form.getInputProps('role')}
          />
          <Button type="submit" size="md" loading={add.isPending}>
            Ajouter
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}
