import {
  ActionIcon,
  Alert,
  Button,
  Group,
  Modal,
  Paper,
  Select,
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
import {
  IconAlertTriangle,
  IconArrowDown,
  IconArrowUp,
  IconEye,
  IconEyeOff,
  IconLifebuoy,
  IconPencil,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createElement, useMemo, useState } from 'react';
import { api } from '@/api/client';
import type { AdminNeed, AdminNeedInput, AdminTheme, PublicTheme } from '@/api/types';
import { DataTable, type DataTableColumn, useTableState } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { notifyError, notifySuccess } from '@/utils/notify';
import { NEED_ICONS, needIconOf } from './needIcons';

const NEEDS_KEY = ['admin', 'needs'] as const;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Badge « À traduire » (traduction anglaise manquante : le français est montré). */
function ToTranslate() {
  return <StatusBadge value={{ label: 'À traduire', color: 'yellow' }} />;
}

/** Icône d'un besoin (clé inconnue : icône par défaut du site). */
function NeedIcon({ iconKey, size }: { iconKey: string; size: number }) {
  return createElement(needIconOf(iconKey), { size });
}

const missingTranslation = (n: AdminNeed) => !n.shortLabelEn || !n.labelEn;

/**
 * « Pour ce que vous vivez » : besoins (Deuil, Anxiété, Famille…) proposés aux fidèles sur
 * l'accueil de l'app et du site. Chaque pastille ouvre les messages d'un thème.
 */
export function AdminNeedsPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<AdminNeed | 'new' | null>(null);
  const table = useTableState({ defaultSort: { key: 'sortOrder', direction: 'asc' } });
  const query = useQuery({
    queryKey: NEEDS_KEY,
    queryFn: () => api.get<AdminNeed[]>('/admin/needs'),
  });
  const needs = useMemo(() => [...(query.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder), [query.data]);
  const refresh = () => queryClient.invalidateQueries({ queryKey: NEEDS_KEY });

  const toggle = useMutation({
    mutationFn: (n: AdminNeed) => api.patch<AdminNeed>(`/admin/needs/${n.id}`, { isActive: !n.isActive }),
    onSuccess: async (n) => {
      notifySuccess(n.isActive ? `« ${n.shortLabel} » est de nouveau proposé aux fidèles.` : `« ${n.shortLabel} » n’est plus proposé aux fidèles.`);
      await refresh();
    },
    onError: notifyError,
  });

  const reorder = useMutation({
    mutationFn: (ids: string[]) => api.put<AdminNeed[]>('/admin/needs/order', { ids }),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: NEEDS_KEY });
      const previous = queryClient.getQueryData<AdminNeed[]>(NEEDS_KEY);
      if (previous) {
        const position = new Map(ids.map((id, i) => [id, (i + 1) * 10]));
        queryClient.setQueryData<AdminNeed[]>(
          NEEDS_KEY,
          previous.map((n) => ({ ...n, sortOrder: position.get(n.id) ?? n.sortOrder })),
        );
      }
      return { previous };
    },
    onSuccess: (list) => {
      queryClient.setQueryData(NEEDS_KEY, list);
      notifySuccess('Ordre enregistré.');
    },
    onError: (error, _ids, context) => {
      if (context?.previous) queryClient.setQueryData(NEEDS_KEY, context.previous);
      notifyError(error);
    },
  });

  const move = (n: AdminNeed, delta: -1 | 1) => {
    const ids = needs.map((x) => x.id);
    const from = ids.indexOf(n.id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    reorder.mutate(ids);
  };

  const remove = useMutation({
    mutationFn: (n: AdminNeed) => api.delete<void>(`/admin/needs/${n.id}`),
    onSuccess: async () => {
      notifySuccess('Besoin supprimé.');
      await refresh();
    },
    onError: notifyError,
  });

  const confirmRemove = (n: AdminNeed) =>
    modals.openConfirmModal({
      title: `Supprimer « ${n.shortLabel} » ?`,
      children: (
        <Stack gap="xs">
          <Text size="sm">
            La pastille disparaîtra tout de suite de l’app et du site. Le thème « {n.theme.name} » et ses messages ne sont pas touchés.
          </Text>
          <Text size="sm">
            La suppression est définitive : libellés et traductions seront perdus. Pour seulement la retirer pendant un temps, désactivez-la plutôt.
          </Text>
        </Stack>
      ),
      labels: { confirm: 'Supprimer définitivement', cancel: 'Annuler' },
      confirmProps: { color: 'orange' },
      onConfirm: () => remove.mutate(n),
    });

  const columns: DataTableColumn<AdminNeed>[] = [
    {
      key: 'sortOrder',
      header: 'Ordre',
      width: 96,
      card: 'field',
      exportable: false,
      value: (n) => n.sortOrder,
      render: (n) => {
        const index = needs.findIndex((x) => x.id === n.id);
        return (
          <Group gap={4} wrap="nowrap" onClick={(e) => e.stopPropagation()}>
            <Tooltip label="Monter" withArrow>
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={`Monter ${n.shortLabel}`}
                disabled={index <= 0 || reorder.isPending}
                onClick={() => move(n, -1)}
              >
                <IconArrowUp size={16} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Descendre" withArrow>
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={`Descendre ${n.shortLabel}`}
                disabled={index === needs.length - 1 || reorder.isPending}
                onClick={() => move(n, 1)}
              >
                <IconArrowDown size={16} />
              </ActionIcon>
            </Tooltip>
          </Group>
        );
      },
    },
    {
      key: 'shortLabel',
      header: 'Pastille',
      card: 'title',
      value: (n) => n.shortLabel,
      render: (n) => {
        return (
          <Group gap="sm" wrap="nowrap">
            <ThemeIcon variant="light" radius="xl" size="lg">
              <NeedIcon iconKey={n.iconKey} size={18} />
            </ThemeIcon>
            <div>
              <Text fw={500}>{n.shortLabel}</Text>
              {n.shortLabelEn ? (
                <Text size="xs" c="dimmed">
                  {n.shortLabelEn}
                </Text>
              ) : (
                <ToTranslate />
              )}
            </div>
          </Group>
        );
      },
    },
    {
      key: 'label',
      header: 'Phrase',
      visibleFrom: 'md',
      value: (n) => n.label,
      render: (n) => (
        <div>
          <Text size="sm">{n.label}</Text>
          {n.labelEn ? (
            <Text size="xs" c="dimmed">
              {n.labelEn}
            </Text>
          ) : (
            <ToTranslate />
          )}
        </div>
      ),
    },
    {
      key: 'theme',
      header: 'Thème lié',
      visibleFrom: 'sm',
      value: (n) => n.theme.name,
      render: (n) => (
        <Group gap={6} wrap="nowrap">
          <Text size="sm">{n.theme.name}</Text>
          {!n.theme.isActive && <StatusBadge value={{ label: 'Thème masqué', color: 'gray' }} />}
        </Group>
      ),
    },
    {
      key: 'teachingCount',
      header: 'Messages',
      numeric: true,
      value: (n) => n.teachingCount,
      render: (n) =>
        n.teachingCount === 0 || !n.theme.isActive ? (
          <Tooltip
            label={!n.theme.isActive ? 'Le thème lié est masqué : la pastille n’apparaît pas chez les fidèles.' : 'Aucun message visible dans ce thème : la pastille n’apparaît pas chez les fidèles.'}
            withArrow
            multiline
            w={260}
          >
            <Group gap={4} justify="flex-end" wrap="nowrap" c="orange.7">
              <IconAlertTriangle size={14} />
              <Text size="sm">{n.teachingCount}</Text>
            </Group>
          </Tooltip>
        ) : (
          n.teachingCount
        ),
    },
    {
      key: 'status',
      header: 'Statut',
      value: (n) => (n.isActive ? 'Actif' : 'Inactif'),
      render: (n) => (
        <Switch
          checked={n.isActive}
          onClick={(e) => e.stopPropagation()}
          onChange={() => toggle.mutate(n)}
          disabled={toggle.isPending}
          aria-label={n.isActive ? `Désactiver ${n.shortLabel}` : `Activer ${n.shortLabel}`}
          label={<StatusBadge value={n.isActive ? { label: 'Actif', color: 'green' } : { label: 'Inactif', color: 'gray' }} />}
        />
      ),
    },
  ];

  const toTranslate = needs.filter(missingTranslation).length;

  return (
    <>
      <PageHeader
        title="Besoins"
        description="« Pour ce que vous vivez » : les pastilles de l’accueil (app et site). Chacune ouvre les messages d’un thème."
        actions={
          <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>
            Ajouter un besoin
          </Button>
        }
      />
      {toTranslate > 0 && (
        <Alert variant="light" color="yellow" mb="md" icon={<IconAlertTriangle size={18} />}>
          {toTranslate === 1 ? '1 besoin n’est pas encore traduit' : `${toTranslate} besoins ne sont pas encore traduits`} en anglais : le français est montré à la place.
        </Alert>
      )}
      <DataTable
        columns={columns}
        data={needs}
        rowKey={(n) => n.id}
        unit={['besoin', 'besoins']}
        state={table}
        mode="client"
        sortMode="client"
        loading={query.isLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        toolbar={false}
        empty={{
          icon: IconLifebuoy,
          title: 'Aucun besoin pour le moment',
          description: 'Les besoins (Deuil, Anxiété, Famille…) aident les fidèles à trouver un message pour ce qu’ils vivent.',
          action: (
            <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>
              Ajouter un besoin
            </Button>
          ),
        }}
        onRowClick={(n) => setEditing(n)}
        rowLabel={(n) => `Modifier ${n.shortLabel}`}
        rowStyle={(n) => (n.isActive ? undefined : { opacity: 0.65 })}
        rowActions={(n) => [
          { label: 'Modifier', icon: IconPencil, onClick: () => setEditing(n) },
          { label: n.isActive ? 'Désactiver' : 'Activer', icon: n.isActive ? IconEyeOff : IconEye, onClick: () => toggle.mutate(n) },
          { label: 'Supprimer', icon: IconTrash, color: 'orange', divider: true, onClick: () => confirmRemove(n) },
        ]}
        exportName="besoins"
      />
      {editing && <NeedModal need={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </>
  );
}

interface NeedForm {
  shortLabel: string;
  shortLabelEn: string;
  label: string;
  labelEn: string;
  themeId: string | null;
  iconKey: string;
  slug: string;
  isActive: boolean;
}

/** Aperçu de la pastille et de la phrase, comme chez les fidèles. */
function NeedPreview({ lang, iconKey, shortLabel, label, missing }: { lang: string; iconKey: string; shortLabel: string; label: string; missing: boolean }) {
  return (
    <Stack gap={6} style={{ flex: 1, minWidth: 0 }}>
      <Group gap={6}>
        <Text size="xs" c="dimmed" fw={600} tt="uppercase">
          {lang}
        </Text>
        {missing && <ToTranslate />}
      </Group>
      <span
        style={{
          display: 'inline-flex',
          alignSelf: 'flex-start',
          alignItems: 'center',
          gap: 8,
          padding: '6px 14px 6px 8px',
          borderRadius: 999,
          background: 'var(--mantine-color-blue-light)',
          color: 'var(--mantine-color-blue-light-color)',
          fontWeight: 600,
          fontSize: 14,
          maxWidth: '100%',
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 24,
            height: 24,
            borderRadius: 999,
            background: 'var(--mantine-color-body)',
          }}
        >
          <NeedIcon iconKey={iconKey} size={15} />
        </span>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{shortLabel || '…'}</span>
      </span>
      <Text size="sm" fw={500} lineClamp={2}>
        {label || '…'}
      </Text>
    </Stack>
  );
}

function NeedModal({ need, onClose, onSaved }: { need: AdminNeed | null; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const themes = useQuery({
    queryKey: ['admin', 'themes'],
    queryFn: () => api.get<AdminTheme[]>('/admin/themes'),
  });
  // Messages visibles par thème (ceux que voient les fidèles), pour prévenir d'une pastille vide
  const visibleCounts = useQuery({
    queryKey: ['admin', 'needs', 'theme-counts'],
    queryFn: () => api.get<PublicTheme[]>('/catalog/themes'),
  });

  const form = useForm<NeedForm>({
    initialValues: {
      shortLabel: need?.shortLabel ?? '',
      shortLabelEn: need?.shortLabelEn ?? '',
      label: need?.label ?? '',
      labelEn: need?.labelEn ?? '',
      themeId: need?.themeId ?? null,
      iconKey: need?.iconKey ?? '',
      slug: need?.slug ?? '',
      isActive: need?.isActive ?? true,
    },
    validate: {
      shortLabel: (v) => (v.trim().length >= 2 ? null : 'Ajoutez un libellé court (2 caractères au moins).'),
      label: (v) => (v.trim().length >= 2 ? null : 'Ajoutez la phrase complète (2 caractères au moins).'),
      themeId: (v) => (v ? null : 'Choisissez le thème que la pastille ouvre.'),
      iconKey: (v) => (v ? null : 'Choisissez une icône.'),
      slug: (v) => (!v.trim() || SLUG_PATTERN.test(v.trim()) ? null : 'Minuscules, chiffres et tirets uniquement.'),
    },
  });

  const save = useMutation({
    mutationFn: (v: NeedForm) => {
      const body: AdminNeedInput = {
        shortLabel: v.shortLabel.trim(),
        shortLabelEn: v.shortLabelEn.trim() || null,
        label: v.label.trim(),
        labelEn: v.labelEn.trim() || null,
        themeId: v.themeId ?? '',
        iconKey: v.iconKey,
        isActive: v.isActive,
        ...(v.slug.trim() && v.slug.trim() !== need?.slug ? { slug: v.slug.trim() } : {}),
      };
      return need ? api.patch<AdminNeed>(`/admin/needs/${need.id}`, body) : api.post<AdminNeed>('/admin/needs', body);
    },
    onSuccess: async (saved) => {
      notifySuccess(need ? `« ${saved.shortLabel} » est à jour.` : `« ${saved.shortLabel} » est ajouté.`);
      await onSaved();
      onClose();
    },
    onError: notifyError,
  });

  const v = form.values;
  const selectedTheme = themes.data?.find((t) => t.id === v.themeId) ?? null;
  const visibleCount = selectedTheme ? (visibleCounts.data?.find((t) => t.id === selectedTheme.id)?.teachingCount ?? 0) : null;
  const themeOptions = (themes.data ?? []).map((t) => ({
    value: t.id,
    label: t.isActive ? t.name : `${t.name} (masqué)`,
  }));

  return (
    <Modal opened onClose={onClose} title={need ? `Modifier « ${need.shortLabel} »` : 'Nouveau besoin'} size="lg">
      <form onSubmit={form.onSubmit((values) => save.mutate(values))}>
        <Stack>
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <TextInput label="Libellé court" description="Texte de la pastille" placeholder="Deuil" maxLength={40} withAsterisk {...form.getInputProps('shortLabel')} />
            <TextInput
              label="Libellé court en anglais"
              description="Vide : le français est montré"
              placeholder="Grief"
              maxLength={40}
              {...form.getInputProps('shortLabelEn')}
            />
            <TextInput label="Phrase complète" description="Ce que vit le fidèle" placeholder="Je traverse un deuil" maxLength={120} withAsterisk {...form.getInputProps('label')} />
            <TextInput
              label="Phrase en anglais"
              description="Vide : le français est montré"
              placeholder="I’m grieving"
              maxLength={120}
              {...form.getInputProps('labelEn')}
            />
          </SimpleGrid>

          <Paper withBorder radius="md" p="md" bg="var(--mantine-color-gray-0)">
            <Text size="sm" fw={600} mb="sm">
              Aperçu
            </Text>
            <Group align="flex-start" gap="xl" wrap="wrap">
              <NeedPreview lang="Français" iconKey={v.iconKey} shortLabel={v.shortLabel.trim()} label={v.label.trim()} missing={false} />
              <NeedPreview
                lang="Anglais"
                iconKey={v.iconKey}
                shortLabel={v.shortLabelEn.trim() || v.shortLabel.trim()}
                label={v.labelEn.trim() || v.label.trim()}
                missing={!v.shortLabelEn.trim() || !v.labelEn.trim()}
              />
            </Group>
          </Paper>

          <Select
            label="Thème lié"
            description="La pastille ouvre les messages de ce thème."
            placeholder={themes.isLoading ? 'Chargement des thèmes…' : 'Choisir un thème'}
            data={themeOptions}
            searchable
            nothingFoundMessage="Aucun thème ne correspond"
            withAsterisk
            {...form.getInputProps('themeId')}
          />
          {selectedTheme && !selectedTheme.isActive && (
            <Alert variant="light" color="yellow" icon={<IconAlertTriangle size={18} />}>
              Ce thème est masqué : la pastille n’apparaîtra pas chez les fidèles tant qu’il n’est pas réactivé (page Thèmes).
            </Alert>
          )}
          {selectedTheme && selectedTheme.isActive && visibleCounts.isSuccess && visibleCount === 0 && (
            <Alert variant="light" color="yellow" icon={<IconAlertTriangle size={18} />}>
              Ce thème n’a encore aucun message visible : la pastille n’apparaîtra pas chez les fidèles tant qu’un message publié n’y est pas rattaché.
            </Alert>
          )}
          {selectedTheme && selectedTheme.isActive && visibleCount !== null && visibleCount > 0 && (
            <Text size="xs" c="dimmed" mt={-8}>
              {visibleCount === 1 ? '1 message visible' : `${visibleCount} messages visibles`} dans ce thème.
            </Text>
          )}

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
            <SimpleGrid cols={{ base: 3, xs: 4, sm: 6 }} spacing="xs" role="radiogroup" aria-label="Icône">
              {NEED_ICONS.map(({ key, label, icon: Icon }) => {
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

          <TextInput
            label="Identifiant (slug)"
            description={need ? 'Évitez de le changer une fois publié.' : 'Facultatif : créé à partir du libellé court, ex : deuil.'}
            placeholder="deuil"
            maxLength={60}
            {...form.getInputProps('slug')}
          />
          <Switch label="Actif (proposé aux fidèles)" {...form.getInputProps('isActive', { type: 'checkbox' })} />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" loading={save.isPending}>
              {need ? 'Enregistrer' : 'Ajouter le besoin'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
