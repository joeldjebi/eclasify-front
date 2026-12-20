import {
  ActionIcon,
  Alert,
  Button,
  Group,
  Modal,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { modals } from '@mantine/modals';
import { IconAlertTriangle, IconArrowDown, IconArrowUp, IconBook, IconEye, IconEyeOff, IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createElement, useMemo, useState } from 'react';
import { ApiError, api } from '@/api/client';
import { type AdminServantType, type AdminServantTypeInput, adminServantTypesKey, useAdminServantTypes } from '@/api/servants';
import { DataTable, type DataTableColumn, useTableState } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { notifyError, notifySuccess } from '@/utils/notify';
import { SERVANT_ICONS, servantIconOf } from './servantIcons';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function ToTranslate() {
  return <StatusBadge value={{ label: 'À traduire', color: 'yellow' }} />;
}

function TypeIcon({ iconKey, size }: { iconKey: string; size: number }) {
  return createElement(servantIconOf(iconKey), { size });
}

const missingTranslation = (t: AdminServantType) => !t.nameEn || !t.namePluralEn;

/**
 * Types de serviteurs (Pasteur, Prophète…) : proposés aux personnes qui demandent un profil sans
 * église, et filtres de l'annuaire.
 */
export function AdminServantTypesPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<AdminServantType | 'new' | null>(null);
  const table = useTableState({ defaultSort: { key: 'sortOrder', direction: 'asc' } });
  const query = useAdminServantTypes();
  const types = useMemo(() => [...(query.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder), [query.data]);
  const refresh = () => queryClient.invalidateQueries({ queryKey: adminServantTypesKey });

  const toggle = useMutation({
    mutationFn: (t: AdminServantType) => api.patch<AdminServantType>(`/admin/servant-types/${t.id}`, { isActive: !t.isActive }),
    onSuccess: async (t) => {
      notifySuccess(t.isActive ? `« ${t.name} » est de nouveau proposé.` : `« ${t.name} » n’est plus proposé aux nouvelles demandes.`);
      await refresh();
    },
    onError: notifyError,
  });

  const reorder = useMutation({
    mutationFn: (ids: string[]) => api.post<AdminServantType[]>('/admin/servant-types/reorder', { ids }),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: adminServantTypesKey });
      const previous = queryClient.getQueryData<AdminServantType[]>(adminServantTypesKey);
      if (previous) {
        const position = new Map(ids.map((id, i) => [id, (i + 1) * 10]));
        queryClient.setQueryData<AdminServantType[]>(
          adminServantTypesKey,
          previous.map((t) => ({ ...t, sortOrder: position.get(t.id) ?? t.sortOrder })),
        );
      }
      return { previous };
    },
    onSuccess: (list) => {
      queryClient.setQueryData(adminServantTypesKey, list);
      notifySuccess('Ordre enregistré.');
    },
    onError: (error, _ids, context) => {
      if (context?.previous) queryClient.setQueryData(adminServantTypesKey, context.previous);
      notifyError(error);
    },
  });

  const move = (t: AdminServantType, delta: -1 | 1) => {
    const ids = types.map((x) => x.id);
    const from = ids.indexOf(t.id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    reorder.mutate(ids);
  };

  const remove = useMutation({
    mutationFn: (t: AdminServantType) => api.delete<void>(`/admin/servant-types/${t.id}`),
    onSuccess: async () => {
      notifySuccess('Type supprimé.');
      await refresh();
    },
    onError: (error, t) => {
      // 409 : des profils utilisent ce type. On montre le message de l'API et on propose de le désactiver.
      if (error instanceof ApiError && error.status === 409) {
        modals.openConfirmModal({
          title: `« ${t.name} » ne peut pas être supprimé`,
          centered: true,
          children: <Text size="sm">{error.message}</Text>,
          labels: { confirm: t.isActive ? 'Désactiver ce type' : 'Compris', cancel: 'Fermer' },
          cancelProps: { variant: 'default' },
          onConfirm: () => {
            if (t.isActive) toggle.mutate(t);
          },
        });
        return;
      }
      notifyError(error);
    },
  });

  const confirmRemove = (t: AdminServantType) =>
    modals.openConfirmModal({
      title: `Supprimer « ${t.name} » ?`,
      children: (
        <Stack gap="xs">
          <Text size="sm">La suppression est définitive : les noms et traductions seront perdus.</Text>
          <Text size="sm">
            Si des serviteurs ont déjà ce type, il ne pourra pas être supprimé : désactivez-le plutôt pour ne plus le proposer.
          </Text>
        </Stack>
      ),
      labels: { confirm: 'Supprimer définitivement', cancel: 'Annuler' },
      confirmProps: { color: 'orange' },
      onConfirm: () => remove.mutate(t),
    });

  const columns: DataTableColumn<AdminServantType>[] = [
    {
      key: 'sortOrder',
      header: 'Ordre',
      width: 96,
      card: 'field',
      exportable: false,
      value: (t) => t.sortOrder,
      render: (t) => {
        const index = types.findIndex((x) => x.id === t.id);
        return (
          <Group gap={4} wrap="nowrap" onClick={(e) => e.stopPropagation()}>
            <Tooltip label="Monter" withArrow>
              <ActionIcon variant="subtle" color="gray" aria-label={`Monter ${t.name}`} disabled={index <= 0 || reorder.isPending} onClick={() => move(t, -1)}>
                <IconArrowUp size={16} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Descendre" withArrow>
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={`Descendre ${t.name}`}
                disabled={index === types.length - 1 || reorder.isPending}
                onClick={() => move(t, 1)}
              >
                <IconArrowDown size={16} />
              </ActionIcon>
            </Tooltip>
          </Group>
        );
      },
    },
    {
      key: 'name',
      header: 'Type',
      card: 'title',
      value: (t) => t.name,
      render: (t) => (
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon variant="light" radius="xl" size="lg">
            <TypeIcon iconKey={t.iconKey} size={18} />
          </ThemeIcon>
          <div>
            <Text fw={500}>{t.name}</Text>
            {t.nameEn ? (
              <Text size="xs" c="dimmed">
                {t.nameEn}
              </Text>
            ) : (
              <ToTranslate />
            )}
          </div>
        </Group>
      ),
    },
    {
      key: 'namePlural',
      header: 'Pluriel',
      visibleFrom: 'sm',
      value: (t) => t.namePlural,
      render: (t) => (
        <div>
          <Text size="sm">{t.namePlural}</Text>
          {t.namePluralEn ? (
            <Text size="xs" c="dimmed">
              {t.namePluralEn}
            </Text>
          ) : (
            <ToTranslate />
          )}
        </div>
      ),
    },
    {
      key: 'total',
      header: 'Profils',
      numeric: true,
      value: (t) => t.total,
      render: (t) => (
        <Tooltip
          withArrow
          multiline
          w={220}
          label={`${t.counts.VERIFIED} validé(s) · ${t.counts.PENDING} en attente · ${t.counts.REJECTED} refusé(s) · ${t.counts.SUSPENDED} suspendu(s)`}
        >
          <Text size="sm" ta="right">
            {t.total}
          </Text>
        </Tooltip>
      ),
    },
    {
      key: 'verified',
      header: 'Validés',
      numeric: true,
      visibleFrom: 'md',
      value: (t) => t.counts.VERIFIED,
      render: (t) => t.counts.VERIFIED,
    },
    {
      key: 'pending',
      header: 'En attente',
      numeric: true,
      visibleFrom: 'md',
      value: (t) => t.counts.PENDING,
      render: (t) => t.counts.PENDING,
    },
    {
      key: 'status',
      header: 'Statut',
      value: (t) => (t.isActive ? 'Actif' : 'Inactif'),
      render: (t) => (
        <Switch
          checked={t.isActive}
          onClick={(e) => e.stopPropagation()}
          onChange={() => toggle.mutate(t)}
          disabled={toggle.isPending}
          aria-label={t.isActive ? `Désactiver ${t.name}` : `Activer ${t.name}`}
          label={<StatusBadge value={t.isActive ? { label: 'Actif', color: 'green' } : { label: 'Inactif', color: 'gray' }} />}
        />
      ),
    },
  ];

  const toTranslate = types.filter(missingTranslation).length;

  return (
    <>
      <PageHeader
        title="Types de serviteurs"
        description="Pasteur, prophète… : les ministères que peut choisir une personne qui sert Dieu sans église inscrite. Ils filtrent aussi l’annuaire."
        actions={
          <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>
            Ajouter un type
          </Button>
        }
      />
      {toTranslate > 0 && (
        <Alert variant="light" color="yellow" mb="md" icon={<IconAlertTriangle size={18} />}>
          {toTranslate === 1 ? '1 type n’est pas encore traduit' : `${toTranslate} types ne sont pas encore traduits`} en anglais : le français est montré à la place.
        </Alert>
      )}
      <DataTable
        columns={columns}
        data={types}
        rowKey={(t) => t.id}
        unit={['type', 'types']}
        state={table}
        mode="client"
        sortMode="client"
        loading={query.isLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        toolbar={false}
        empty={{
          icon: IconBook,
          title: 'Aucun type pour le moment',
          description: 'Ajoutez au moins un type (Pasteur, Prophète…) pour que des serviteurs puissent faire une demande.',
          action: (
            <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>
              Ajouter un type
            </Button>
          ),
        }}
        onRowClick={(t) => setEditing(t)}
        rowLabel={(t) => `Modifier ${t.name}`}
        rowStyle={(t) => (t.isActive ? undefined : { opacity: 0.65 })}
        rowActions={(t) => [
          { label: 'Modifier', icon: IconPencil, onClick: () => setEditing(t) },
          { label: t.isActive ? 'Désactiver' : 'Activer', icon: t.isActive ? IconEyeOff : IconEye, onClick: () => toggle.mutate(t) },
          { label: 'Supprimer', icon: IconTrash, color: 'orange', divider: true, onClick: () => confirmRemove(t) },
        ]}
        exportName="types-de-serviteurs"
      />
      {editing && <TypeModal type={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </>
  );
}

interface TypeForm {
  name: string;
  nameEn: string;
  namePlural: string;
  namePluralEn: string;
  iconKey: string;
  slug: string;
  isActive: boolean;
}

function TypeModal({ type, onClose, onSaved }: { type: AdminServantType | null; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const form = useForm<TypeForm>({
    initialValues: {
      name: type?.name ?? '',
      nameEn: type?.nameEn ?? '',
      namePlural: type?.namePlural ?? '',
      namePluralEn: type?.namePluralEn ?? '',
      iconKey: type?.iconKey ?? '',
      slug: type?.slug ?? '',
      isActive: type?.isActive ?? true,
    },
    validate: {
      name: (v) => (v.trim().length >= 2 ? null : 'Ajoutez le nom (2 caractères au moins).'),
      namePlural: (v) => (v.trim().length >= 2 ? null : 'Ajoutez le pluriel (2 caractères au moins).'),
      iconKey: (v) => (v ? null : 'Choisissez une icône.'),
      slug: (v) => (type || !v.trim() || SLUG_PATTERN.test(v.trim()) ? null : 'Minuscules, chiffres et tirets uniquement.'),
    },
  });

  const save = useMutation({
    mutationFn: (v: TypeForm) => {
      const body: AdminServantTypeInput = {
        name: v.name.trim(),
        nameEn: v.nameEn.trim() || null,
        namePlural: v.namePlural.trim(),
        namePluralEn: v.namePluralEn.trim() || null,
        iconKey: v.iconKey,
        isActive: v.isActive,
        // L'identifiant ne change plus une fois le type créé
        ...(!type && v.slug.trim() ? { slug: v.slug.trim() } : {}),
      };
      return type
        ? api.patch<AdminServantType>(`/admin/servant-types/${type.id}`, body)
        : api.post<AdminServantType>('/admin/servant-types', body);
    },
    onSuccess: async (saved) => {
      notifySuccess(type ? `« ${saved.name} » est à jour.` : `« ${saved.name} » est ajouté.`);
      await onSaved();
      onClose();
    },
    onError: notifyError,
  });

  const v = form.values;

  return (
    <Modal opened onClose={onClose} title={type ? `Modifier « ${type.name} »` : 'Nouveau type de serviteur'} size="lg">
      <form onSubmit={form.onSubmit((values) => save.mutate(values))}>
        <Stack>
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <TextInput label="Nom" description="Au singulier" placeholder="Pasteur" maxLength={60} withAsterisk {...form.getInputProps('name')} />
            <TextInput label="Nom en anglais" description="Vide : le français est montré" placeholder="Pastor" maxLength={60} {...form.getInputProps('nameEn')} />
            <TextInput label="Pluriel" description="Pour l’annuaire" placeholder="Pasteurs" maxLength={60} withAsterisk {...form.getInputProps('namePlural')} />
            <TextInput
              label="Pluriel en anglais"
              description="Vide : le français est montré"
              placeholder="Pastors"
              maxLength={60}
              {...form.getInputProps('namePluralEn')}
            />
          </SimpleGrid>

          <div>
            <Text size="sm" fw={500}>
              Icône{' '}
              <Text span c="red">
                *
              </Text>
            </Text>
            <Text size="xs" c="dimmed" mb={8}>
              Icônes connues de l’app et du site.
            </Text>
            <SimpleGrid cols={{ base: 3, xs: 4 }} spacing="xs" role="radiogroup" aria-label="Icône">
              {SERVANT_ICONS.map(({ key, label, icon: Icon }) => {
                const selected = v.iconKey === key;
                return (
                  <UnstyledButton
                    key={key}
                    role="radio"
                    aria-checked={selected}
                    aria-label={label}
                    onClick={() => form.setFieldValue('iconKey', key)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 4,
                      padding: '10px 4px',
                      borderRadius: 'var(--mantine-radius-md)',
                      border: `1px solid ${selected ? 'var(--mantine-color-blue-6)' : 'var(--mantine-color-default-border)'}`,
                      background: selected ? 'var(--mantine-color-blue-light)' : 'transparent',
                      color: selected ? 'var(--mantine-color-blue-light-color)' : undefined,
                    }}
                  >
                    <Icon size={22} />
                    <Text size="xs" ta="center" lh={1.2}>
                      {label}
                    </Text>
                  </UnstyledButton>
                );
              })}
            </SimpleGrid>
            {form.errors.iconKey && (
              <Text size="xs" c="red" mt={4}>
                {form.errors.iconKey}
              </Text>
            )}
          </div>

          {!type && (
            <TextInput
              label="Identifiant (slug)"
              description="Facultatif : créé à partir du nom, ex : pasteur. Il ne change plus ensuite."
              placeholder="pasteur"
              maxLength={60}
              {...form.getInputProps('slug')}
            />
          )}
          <Switch label="Actif (proposé aux nouvelles demandes)" {...form.getInputProps('isActive', { type: 'checkbox' })} />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" loading={save.isPending}>
              {type ? 'Enregistrer' : 'Ajouter le type'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
