import { Button, Group, Modal, NumberInput, Stack, Switch, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { modals } from '@mantine/modals';
import { IconEye, IconEyeOff, IconPencil, IconPlus, IconTags, IconTrash } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/client';
import type { AdminTheme } from '@/api/types';
import { DataTable, type DataTableColumn, useTableState } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { notifyError, notifySuccess } from '@/utils/notify';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

interface ThemeForm {
  name: string;
  /** Nom anglais (app en anglais) ; vide : le nom français est utilisé */
  nameEn: string;
  slug: string;
  iconKey: string;
  sortOrder: number | '';
  isActive: boolean;
}

/** « Famille & couple » → « famille-couple » */
const toSlug = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Thèmes de besoin (Foi, Prière, Famille & couple…) : puces de l'app et filtre du catalogue. */
export function AdminThemesPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<AdminTheme | 'new' | null>(null);
  const table = useTableState({ defaultSort: { key: 'sortOrder', direction: 'asc' } });
  const query = useQuery({
    queryKey: ['admin', 'themes'],
    queryFn: () => api.get<AdminTheme[]>('/admin/themes'),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'themes'] }).then(() => queryClient.invalidateQueries({ queryKey: ['themes'] }));

  const toggle = useMutation({
    mutationFn: (t: AdminTheme) => api.patch<AdminTheme>(`/admin/themes/${t.id}`, { isActive: !t.isActive }),
    onSuccess: async (t) => {
      notifySuccess(t.isActive ? 'Thème activé.' : 'Thème masqué dans l’app.');
      await refresh();
    },
    onError: notifyError,
  });
  const remove = useMutation({
    mutationFn: (t: AdminTheme) => api.delete<void>(`/admin/themes/${t.id}`),
    onSuccess: async () => {
      notifySuccess('Thème supprimé.');
      await refresh();
    },
    onError: notifyError,
  });

  const confirmRemove = (t: AdminTheme) =>
    modals.openConfirmModal({
      title: `Supprimer « ${t.name} » ?`,
      children: (
        <Text size="sm">
          Il sera retiré des {t.teachingCount} enseignement(s) qui l’utilisent. Pour seulement le masquer dans l’app, désactivez-le.
        </Text>
      ),
      labels: { confirm: 'Supprimer', cancel: 'Annuler' },
      confirmProps: { color: 'orange' },
      onConfirm: () => remove.mutate(t),
    });

  const columns: DataTableColumn<AdminTheme>[] = [
    { key: 'sortOrder', header: 'Ordre', numeric: true, sortable: true, width: 80, value: (t) => t.sortOrder },
    { key: 'name', header: 'Thème', sortable: true, card: 'title', value: (t) => t.name, render: (t) => <Text fw={500}>{t.name}</Text> },
    {
      key: 'nameEn',
      header: 'En anglais',
      visibleFrom: 'sm',
      value: (t) => t.nameEn ?? '',
      render: (t) =>
        t.nameEn ? (
          <Text size="sm">{t.nameEn}</Text>
        ) : (
          <Text size="sm" c="dimmed">
            À traduire
          </Text>
        ),
    },
    { key: 'slug', header: 'Identifiant', visibleFrom: 'sm', value: (t) => t.slug, render: (t) => <Text size="sm" ff="monospace">{t.slug}</Text> },
    { key: 'iconKey', header: 'Icône', visibleFrom: 'md', value: (t) => t.iconKey, render: (t) => <Text size="sm" ff="monospace">{t.iconKey}</Text> },
    { key: 'teachingCount', header: 'Enseignements', numeric: true, sortable: true, value: (t) => t.teachingCount },
    {
      key: 'status',
      header: 'Statut',
      value: (t) => (t.isActive ? 'Actif' : 'Masqué'),
      render: (t) => (
        <Switch
          checked={t.isActive}
          onClick={(e) => e.stopPropagation()}
          onChange={() => toggle.mutate(t)}
          disabled={toggle.isPending}
          label={<StatusBadge value={t.isActive ? { label: 'Actif', color: 'green' } : { label: 'Masqué', color: 'gray' }} />}
        />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Thèmes"
        description="Thèmes de besoin proposés dans l’app et sur les enseignements (3 au maximum par enseignement)."
        actions={
          <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>
            Ajouter un thème
          </Button>
        }
      />
      <DataTable
        columns={columns}
        data={query.data}
        rowKey={(t) => t.id}
        unit={['thème', 'thèmes']}
        state={table}
        mode="client"
        sortMode="client"
        loading={query.isLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        search={{ placeholder: 'Rechercher un thème…', text: (t) => `${t.name} ${t.nameEn ?? ''} ${t.slug}` }}
        empty={{
          icon: IconTags,
          title: 'Aucun thème',
          description: 'Les thèmes aident les fidèles à trouver un enseignement selon leur besoin.',
          action: (
            <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>
              Ajouter un thème
            </Button>
          ),
        }}
        onRowClick={(t) => setEditing(t)}
        rowLabel={(t) => `Modifier ${t.name}`}
        rowActions={(t) => [
          { label: 'Modifier', icon: IconPencil, onClick: () => setEditing(t) },
          { label: t.isActive ? 'Masquer dans l’app' : 'Afficher dans l’app', icon: t.isActive ? IconEyeOff : IconEye, onClick: () => toggle.mutate(t) },
          { label: 'Supprimer', icon: IconTrash, color: 'orange', divider: true, onClick: () => confirmRemove(t) },
        ]}
        exportName="themes"
      />
      {editing && (
        <ThemeModal
          theme={editing === 'new' ? null : editing}
          nextOrder={Math.max(0, ...(query.data ?? []).map((t) => t.sortOrder)) + 10}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
    </>
  );
}

function ThemeModal({ theme, nextOrder, onClose, onSaved }: { theme: AdminTheme | null; nextOrder: number; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [slugTouched, setSlugTouched] = useState(Boolean(theme));
  const form = useForm<ThemeForm>({
    initialValues: {
      name: theme?.name ?? '',
      nameEn: theme?.nameEn ?? '',
      slug: theme?.slug ?? '',
      iconKey: theme?.iconKey ?? '',
      sortOrder: theme?.sortOrder ?? nextOrder,
      isActive: theme?.isActive ?? true,
    },
    validate: {
      name: (v) => (v.trim().length >= 2 ? null : 'Ajoutez un nom (2 caractères au moins).'),
      slug: (v) => (SLUG_PATTERN.test(v) ? null : 'Minuscules, chiffres et tirets uniquement'),
      iconKey: (v) => (SLUG_PATTERN.test(v) ? null : 'Minuscules, chiffres et tirets uniquement'),
    },
  });
  const save = useMutation({
    mutationFn: (v: ThemeForm) => {
      const body = { ...v, name: v.name.trim(), nameEn: v.nameEn.trim() || null, sortOrder: v.sortOrder === '' ? undefined : v.sortOrder };
      return theme ? api.patch<AdminTheme>(`/admin/themes/${theme.id}`, body) : api.post<AdminTheme>('/admin/themes', body);
    },
    onSuccess: async () => {
      notifySuccess(theme ? 'Thème modifié.' : 'Thème ajouté.');
      await onSaved();
      onClose();
    },
    onError: notifyError,
  });

  return (
    <Modal opened onClose={onClose} title={theme ? 'Modifier le thème' : 'Nouveau thème'}>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput
            label="Nom"
            placeholder="Famille & couple"
            {...form.getInputProps('name')}
            onChange={(e) => {
              const name = e.currentTarget.value;
              form.setFieldValue('name', name);
              if (!slugTouched) form.setFieldValue('slug', toSlug(name));
            }}
          />
          <TextInput
            label="Nom en anglais"
            description="Affiché quand l’app est en anglais. Laissé vide, le nom français est utilisé."
            placeholder="Family & Marriage"
            maxLength={60}
            {...form.getInputProps('nameEn')}
          />
          <TextInput
            label="Identifiant (slug)"
            description="Utilisé dans les filtres de l’app, ex : famille-couple. Évitez de le changer une fois publié."
            {...form.getInputProps('slug')}
            onChange={(e) => {
              setSlugTouched(true);
              form.setFieldValue('slug', e.currentTarget.value);
            }}
          />
          <TextInput label="Clé d’icône" description="Nom d’icône interprété par l’app, ex : family, prayer, healing." {...form.getInputProps('iconKey')} />
          <NumberInput label="Ordre d’affichage" min={0} step={10} {...form.getInputProps('sortOrder')} />
          <Switch label="Actif (visible dans l’app)" {...form.getInputProps('isActive', { type: 'checkbox' })} />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" loading={save.isPending}>
              Enregistrer
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
