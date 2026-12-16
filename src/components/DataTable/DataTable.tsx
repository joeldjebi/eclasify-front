import { friendlyError } from '@/api/errors';
import {
  ActionIcon,
  Alert,
  Box,
  Button,
  Card,
  Checkbox,
  Group,
  Loader,
  Menu,
  Pagination,
  Select,
  Skeleton,
  Stack,
  Table,
  Text,
  TextInput,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import { useLocalStorage, useMediaQuery } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import {
  IconAlertCircle,
  IconArrowDown,
  IconArrowUp,
  IconArrowsSort,
  IconDots,
  IconDownload,
  IconFilterOff,
  IconLayoutList,
  IconLayoutRows,
  IconRefresh,
  IconSearch,
  IconSearchOff,
  IconX,
  type Icon,
} from '@tabler/icons-react';
import { type CSSProperties, type KeyboardEvent, type ReactNode, useMemo, useState } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { getLanguage, useT } from '@/i18n';
import { formatNumber } from '@/utils/format';
import { downloadCsv, toCsv } from './csv';
import classes from './DataTable.module.css';
import { PAGE_SIZES, type SortState, type TableState } from './useTableState';

export interface DataTableColumn<T> {
  key: string;
  /** Titre de colonne (aussi utilisé dans l'export CSV et en vue cartes) */
  header: string;
  /** Rendu de la cellule ; par défaut, la valeur formatée */
  render?: (row: T) => ReactNode;
  /** Valeur brute : tri local, export CSV, rendu par défaut */
  value?: (row: T) => string | number | null | undefined;
  sortable?: boolean;
  /** Nombre : aligné à droite, chiffres à largeur fixe, format fr-FR */
  numeric?: boolean;
  align?: 'left' | 'center' | 'right';
  width?: number | string;
  /** Masquée sur les écrans plus étroits (vue tableau) */
  visibleFrom?: 'sm' | 'md' | 'lg' | 'xl';
  /** Rôle dans la vue cartes (mobile) : titre, sous-titre, champ (par défaut) ou masquée */
  card?: 'title' | 'subtitle' | 'field' | 'hidden';
  /** Inclure dans l'export CSV (par défaut : si `value` est fourni) */
  exportable?: boolean;
  /** Colonne absente de l'écran, présente seulement dans l'export CSV */
  exportOnly?: boolean;
  /** Titre de colonne sur plusieurs lignes (colonnes de chiffres aux titres longs) */
  wrapHeader?: boolean;
}

export interface RowAction {
  label: string;
  icon?: Icon;
  color?: string;
  onClick: () => void;
  disabled?: boolean;
  hidden?: boolean;
  /** Séparateur avant cette action */
  divider?: boolean;
}

export interface BulkAction<T> {
  label: string;
  icon?: Icon;
  color?: string;
  onClick: (rows: T[]) => void | Promise<unknown>;
  /** Demande de confirmation (texte affiché) */
  confirm?: (rows: T[]) => string;
  disabled?: (rows: T[]) => boolean;
}

interface Props<T> {
  columns: DataTableColumn<T>[];
  data: T[] | undefined;
  rowKey: (row: T) => string;
  /** Unité affichée dans le compteur : ['enseignement', 'enseignements'] */
  unit: [string, string];
  /** État partagé (page, tri, recherche) issu de useTableState */
  state?: TableState;
  /**
   * server : les données sont déjà la page demandée (total fourni par l'API) ;
   * client : toutes les lignes sont fournies, le tableau filtre, trie et pagine lui-même.
   */
  mode?: 'server' | 'client';
  total?: number;
  /** Tri fait par l'API (server) ou sur les lignes affichées (client) */
  sortMode?: 'server' | 'client';
  loading?: boolean;
  /** Rechargement en arrière-plan (données précédentes affichées) */
  fetching?: boolean;
  error?: unknown;
  onRetry?: () => void;
  /** Champ de recherche ; en mode client, texte cherché dans chaque ligne */
  search?: { placeholder: string; text?: (row: T) => string };
  /** Filtres (puces, listes) affichés à côté de la recherche */
  filters?: ReactNode;
  toolbarActions?: ReactNode;
  empty: { icon: Icon; title: string; description?: ReactNode; action?: ReactNode };
  onRowClick?: (row: T) => void;
  /** Libellé accessible de la ligne cliquable (ex : « Ouvrir La foi ») */
  rowLabel?: (row: T) => string;
  rowActions?: (row: T) => RowAction[];
  rowStyle?: (row: T) => CSSProperties | undefined;
  bulkActions?: BulkAction<T>[];
  /** Nom du fichier CSV (sans extension) : active le bouton d'export */
  exportName?: string;
  /** Largeur minimale du tableau avant défilement horizontal */
  minWidth?: number;
  /** Afficher la barre d'outils (recherche, densité, export) */
  toolbar?: boolean;
  /** Défilement horizontal dans la carte même sur grand écran (tableaux à nombreuses colonnes) ; l'en-tête n'est alors plus collant. */
  scrollX?: boolean;
}

function compare(a: string | number | null | undefined, b: string | number | null | undefined) {
  if (a === null || a === undefined) return b === null || b === undefined ? 0 : 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), getLanguage(), { numeric: true, sensitivity: 'base' });
}

function defaultCell<T>(col: DataTableColumn<T>, row: T): ReactNode {
  if (col.render) return col.render(row);
  const v = col.value?.(row);
  if (v === null || v === undefined || v === '') return '—';
  return typeof v === 'number' ? formatNumber(v) : v;
}

/**
 * Tableau du back-office : pagination (serveur ou locale), tri, recherche, filtres, en-tête collant,
 * squelettes de chargement, états vide et erreur, actions par ligne, sélection multiple avec
 * barre d'actions groupées, densité, export CSV et vue en cartes sur téléphone.
 */
export function DataTable<T>({
  columns,
  data,
  rowKey,
  unit,
  state,
  mode = 'server',
  total: totalProp,
  sortMode = 'server',
  loading,
  fetching,
  error,
  onRetry,
  search,
  filters,
  toolbarActions,
  empty,
  onRowClick,
  rowLabel,
  rowActions,
  rowStyle,
  bulkActions,
  exportName,
  minWidth = 720,
  toolbar = true,
  scrollX = false,
}: Props<T>) {
  const { t, lang } = useT();
  const [density, setDensity] = useLocalStorage<'comfortable' | 'compact'>({
    key: 'eclesify.table.density',
    defaultValue: 'comfortable',
  });
  const isPhone = useMediaQuery('(max-width: 40em)');
  const isWide = useMediaQuery('(min-width: 62em)');
  const fits = isWide && !scrollX;
  const [localSort, setLocalSort] = useState<SortState | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const sort = state?.sort ?? localSort;
  const setSort = (s: SortState | null) => (state ? state.setSort(s) : setLocalSort(s));
  const page = state?.page ?? 1;
  const limit = state?.limit ?? 20;

  // Lignes affichées : en mode client, filtrage, tri et découpage ici
  const { rows, total } = useMemo(() => {
    const all = data ?? [];
    if (mode === 'server') {
      let r = all;
      if (sortMode === 'client' && sort) {
        const col = columns.find((c) => c.key === sort.key);
        if (col?.value) {
          r = [...all].sort((a, b) => compare(col.value!(a), col.value!(b)) * (sort.direction === 'asc' ? 1 : -1));
        }
      }
      return { rows: r, total: totalProp ?? all.length };
    }
    const q = (state?.debouncedSearch ?? '').toLocaleLowerCase(lang);
    let r = q && search?.text ? all.filter((row) => search.text!(row).toLocaleLowerCase(lang).includes(q)) : all;
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col?.value) r = [...r].sort((a, b) => compare(col.value!(a), col.value!(b)) * (sort.direction === 'asc' ? 1 : -1));
    }
    return { rows: r.slice((page - 1) * limit, page * limit), total: r.length };
  }, [data, mode, sortMode, sort, columns, totalProp, state?.debouncedSearch, search, page, limit, lang]);


  const selectable = Boolean(bulkActions?.length);
  // La sélection ne compte que les lignes affichées (changer de page ou de filtre la vide de fait)
  const selectedRows = rows.filter((r) => selected.includes(rowKey(r)));
  const allSelected = rows.length > 0 && selectedRows.length === rows.length;
  const toggleRow = (key: string) => setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const runBulk = async (action: BulkAction<T>) => {
    const go = async () => {
      setBulkBusy(true);
      try {
        await action.onClick(selectedRows);
        setSelected([]);
      } finally {
        setBulkBusy(false);
      }
    };
    if (action.confirm) {
      modals.openConfirmModal({
        title: action.label,
        children: <Text size="sm">{action.confirm(selectedRows)}</Text>,
        labels: { confirm: action.label, cancel: t('common.cancel') },
        confirmProps: { color: action.color },
        onConfirm: () => void go(),
      });
    } else {
      await go();
    }
  };

  const shown = columns.filter((c) => !c.exportOnly);

  const exportCsv = () => {
    const cols = columns.filter((c) => c.exportable ?? Boolean(c.value));
    const source = mode === 'client' ? (data ?? []) : rows;
    downloadCsv(
      `${exportName}-${new Date().toISOString().slice(0, 10)}`,
      toCsv(
        cols.map((c) => c.header),
        source.map((r) => cols.map((c) => c.value?.(r) ?? null)),
      ),
    );
  };

  const onHeaderClick = (col: DataTableColumn<T>) => {
    if (!col.sortable) return;
    if (sort?.key !== col.key) setSort({ key: col.key, direction: col.numeric ? 'desc' : 'asc' });
    else setSort({ key: col.key, direction: sort.direction === 'asc' ? 'desc' : 'asc' });
  };

  const align = (col: DataTableColumn<T>) => col.align ?? (col.numeric ? 'right' : 'left');
  const verticalSpacing = density === 'compact' ? 6 : 'sm';
  const rowActionsFor = (row: T) => (rowActions ? rowActions(row).filter((a) => !a.hidden) : []);

  const rowKeyDown = (e: KeyboardEvent, row: T) => {
    if (onRowClick && (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
      e.preventDefault();
      onRowClick(row);
    }
  };

  const actionsMenu = (row: T) => {
    const actions = rowActionsFor(row);
    if (actions.length === 0) return null;
    return (
      <Menu position="bottom-end" withinPortal shadow="md" radius="md">
        <Menu.Target>
          <ActionIcon variant="subtle" color="gray" size="lg" aria-label={t('dataTable.actions')} onClick={(e) => e.stopPropagation()}>
            <IconDots size={18} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown onClick={(e) => e.stopPropagation()}>
          {actions.map((a) => (
            <div key={a.label}>
              {a.divider && <Menu.Divider />}
              <Menu.Item color={a.color} disabled={a.disabled} leftSection={a.icon ? <a.icon size={16} /> : undefined} onClick={a.onClick}>
                {a.label}
              </Menu.Item>
            </div>
          ))}
        </Menu.Dropdown>
      </Menu>
    );
  };

  // ── Barre d'outils ──
  const toolbarNode = toolbar && (
    <Group justify="space-between" gap="sm" p="md" wrap="wrap" className={classes.toolbar}>
      <Group gap="sm" wrap="wrap" style={{ flex: 1, minWidth: 0 }}>
        {search && state && (
          <TextInput
            aria-label={search.placeholder}
            placeholder={search.placeholder}
            leftSection={<IconSearch size={16} />}
            rightSection={
              state.search ? (
                <ActionIcon variant="subtle" color="gray" size="sm" aria-label={t('dataTable.clearSearch')} onClick={() => state.setSearch('')}>
                  <IconX size={14} />
                </ActionIcon>
              ) : fetching ? (
                <Loader size={14} />
              ) : null
            }
            value={state.search}
            onChange={(e) => state.setSearch(e.currentTarget.value)}
            w={{ base: '100%', xs: 280 }}
          />
        )}
        {filters}
      </Group>
      <Group gap={6} wrap="nowrap">
        {toolbarActions}
        {!isPhone && (
          <Tooltip label={density === 'compact' ? t('dataTable.densityComfortable') : t('dataTable.densityCompact')}>
            <ActionIcon
              variant="subtle"
              color="gray"
              size="lg"
              aria-label={density === 'compact' ? t('dataTable.showComfortable') : t('dataTable.showCompact')}
              onClick={() => setDensity(density === 'compact' ? 'comfortable' : 'compact')}
            >
              {density === 'compact' ? <IconLayoutRows size={18} /> : <IconLayoutList size={18} />}
            </ActionIcon>
          </Tooltip>
        )}
        {exportName && (
          <Tooltip label={t('dataTable.exportTooltip')}>
            <ActionIcon variant="subtle" color="gray" size="lg" aria-label={t('dataTable.export')} onClick={exportCsv} disabled={!rows.length}>
              <IconDownload size={18} />
            </ActionIcon>
          </Tooltip>
        )}
      </Group>
    </Group>
  );

  // ── Barre d'actions groupées ──
  const bulkBar = selectable && selectedRows.length > 0 && (
    <Group justify="space-between" px="md" py="xs" className={classes.bulkBar} wrap="wrap" role="region" aria-label={t('dataTable.bulkActions')}>
      <Text size="sm" fw={600}>
        {t('dataTable.selected', { count: selectedRows.length, unit: selectedRows.length > 1 ? unit[1] : unit[0] })}
      </Text>
      <Group gap="xs" wrap="wrap">
        {bulkActions!.map((a) => (
          <Button
            key={a.label}
            size="xs"
            variant="light"
            color={a.color}
            leftSection={a.icon ? <a.icon size={14} /> : undefined}
            loading={bulkBusy}
            disabled={a.disabled?.(selectedRows)}
            onClick={() => void runBulk(a)}
          >
            {a.label}
          </Button>
        ))}
        <Button size="xs" variant="subtle" color="gray" onClick={() => setSelected([])}>
          {t('common.cancel')}
        </Button>
      </Group>
    </Group>
  );

  // ── Contenu ──
  let body: ReactNode;
  if (error && !data) {
    body = (
      <Alert m="md" color="orange" variant="light" radius="lg" icon={<IconAlertCircle size={18} />} title={t('dataTable.loadError')}>
        <Stack gap="xs" align="flex-start">
          <Text size="sm">
            {friendlyError(error)} {t('dataTable.dataSafe')}
          </Text>
          {onRetry && (
            <Button size="sm" variant="light" color="orange" leftSection={<IconRefresh size={16} />} onClick={onRetry}>
              {t('common.retry')}
            </Button>
          )}
        </Stack>
      </Alert>
    );
  } else if (!loading && rows.length === 0) {
    body = state?.isFiltered ? (
      <EmptyState
        icon={IconSearchOff}
        title={t('dataTable.noResults')}
        description={t('dataTable.noResultsDescription')}
        action={
          <Button variant="light" leftSection={<IconFilterOff size={16} />} onClick={state.resetFilters}>
            {t('dataTable.clearFilters')}
          </Button>
        }
      />
    ) : (
      <EmptyState icon={empty.icon} title={empty.title} description={empty.description} action={empty.action} />
    );
  } else if (isPhone) {
    // Vue cartes (téléphone)
    const title = shown.find((c) => c.card === 'title') ?? shown[0];
    const subtitle = shown.find((c) => c.card === 'subtitle');
    const fields = shown.filter((c) => c !== title && c !== subtitle && c.card !== 'hidden');
    body = (
      <Stack gap="sm" p="sm">
        {loading
          ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} h={96} radius="lg" />)
          : rows.map((row) => {
              const key = rowKey(row);
              return (
                <Card
                  key={key}
                  p="md"
                  radius="lg"
                  className={onRowClick ? classes.clickableCard : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={(e: KeyboardEvent) => rowKeyDown(e, row)}
                  tabIndex={onRowClick ? 0 : undefined}
                  role={onRowClick ? 'button' : undefined}
                  aria-label={onRowClick && rowLabel ? rowLabel(row) : undefined}
                  style={rowStyle?.(row)}
                >
                  <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
                    {selectable && (
                      <Checkbox
                        aria-label={t('dataTable.select')}
                        checked={selected.includes(key)}
                        onChange={() => toggleRow(key)}
                        onClick={(e) => e.stopPropagation()}
                        mt={4}
                      />
                    )}
                    <Box style={{ flex: 1, minWidth: 0 }}>
                      <div>{defaultCell(title, row)}</div>
                      {subtitle && (
                        <Text size="sm" c="dimmed" component="div">
                          {defaultCell(subtitle, row)}
                        </Text>
                      )}
                    </Box>
                    {actionsMenu(row)}
                  </Group>
                  {fields.length > 0 && (
                    <div className={classes.cardFields}>
                      {fields.map((c) => (
                        <div key={c.key} className={classes.cardField}>
                          <Text size="xs" c="dimmed">
                            {c.header}
                          </Text>
                          <Text size="sm" component="div" className={c.numeric ? classes.numeric : undefined}>
                            {defaultCell(c, row)}
                          </Text>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
      </Stack>
    );
  } else {
    const table = (
      <Table
        highlightOnHover={Boolean(onRowClick)}
        verticalSpacing={verticalSpacing}
        horizontalSpacing="md"
        stickyHeader={Boolean(fits)}
        stickyHeaderOffset={56}
        miw={fits ? undefined : minWidth}
        className={classes.table}
      >
        <Table.Thead>
          <Table.Tr>
            {selectable && (
              <Table.Th w={44}>
                <Checkbox
                  aria-label={t('dataTable.selectPage')}
                  checked={allSelected}
                  indeterminate={selectedRows.length > 0 && !allSelected}
                  onChange={() => setSelected(allSelected ? [] : rows.map(rowKey))}
                />
              </Table.Th>
            )}
            {shown.map((col) => {
              const active = sort?.key === col.key;
              return (
                <Table.Th
                  key={col.key}
                  w={col.width}
                  ta={align(col)}
                  visibleFrom={col.visibleFrom}
                  aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : col.sortable ? 'none' : undefined}
                >
                  {col.sortable ? (
                    <UnstyledButton
                      onClick={() => onHeaderClick(col)}
                      className={classes.sortButton}
                      data-active={active || undefined}
                      data-wrap={col.wrapHeader || undefined}
                      style={{ justifyContent: align(col) === 'right' ? 'flex-end' : 'flex-start', textAlign: align(col) }}
                      aria-label={t('dataTable.sortBy', { column: col.header })}
                    >
                      {col.header}
                      {active ? (
                        sort.direction === 'asc' ? (
                          <IconArrowUp size={14} />
                        ) : (
                          <IconArrowDown size={14} />
                        )
                      ) : (
                        <IconArrowsSort size={14} className={classes.sortIdle} />
                      )}
                    </UnstyledButton>
                  ) : (
                    col.header
                  )}
                </Table.Th>
              );
            })}
            {rowActions && (
              <Table.Th w={52}>
                <span className={classes.srOnly}>{t('dataTable.actions')}</span>
              </Table.Th>
            )}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody style={{ opacity: fetching && !loading ? 0.6 : 1, transition: 'opacity 120ms' }}>
          {loading
            ? Array.from({ length: Math.min(limit, 8) }, (_, i) => (
                <Table.Tr key={i}>
                  {selectable && <Table.Td />}
                  {shown.map((col) => (
                    <Table.Td key={col.key} visibleFrom={col.visibleFrom}>
                      <Skeleton h={14} w={col.numeric ? 40 : '70%'} ml={col.numeric ? 'auto' : 0} radius="xl" />
                    </Table.Td>
                  ))}
                  {rowActions && <Table.Td />}
                </Table.Tr>
              ))
            : rows.map((row) => {
                const key = rowKey(row);
                return (
                  <Table.Tr
                    key={key}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={(e) => rowKeyDown(e, row)}
                    tabIndex={onRowClick ? 0 : undefined}
                    aria-label={onRowClick && rowLabel ? rowLabel(row) : undefined}
                    className={onRowClick ? classes.clickableRow : undefined}
                    data-selected={selected.includes(key) || undefined}
                    style={rowStyle?.(row)}
                  >
                    {selectable && (
                      <Table.Td onClick={(e) => e.stopPropagation()}>
                        <Checkbox aria-label={t('dataTable.select')} checked={selected.includes(key)} onChange={() => toggleRow(key)} />
                      </Table.Td>
                    )}
                    {shown.map((col) => (
                      <Table.Td key={col.key} ta={align(col)} visibleFrom={col.visibleFrom} className={col.numeric ? classes.numeric : undefined}>
                        {defaultCell(col, row)}
                      </Table.Td>
                    ))}
                    {rowActions && <Table.Td ta="right">{actionsMenu(row)}</Table.Td>}
                  </Table.Tr>
                );
              })}
        </Table.Tbody>
      </Table>
    );
    body = fits ? table : <Table.ScrollContainer minWidth={minWidth}>{table}</Table.ScrollContainer>;
  }

  // ── Pied : compteur, taille de page, pagination ──
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  const pages = Math.max(1, Math.ceil(total / limit));
  const footer = !loading && !(error && !data) && total > 0 && (
    <Group justify="space-between" px="md" py="sm" className={classes.footer} wrap="wrap" gap="sm">
      <Group gap="xs" wrap="nowrap">
        <Text size="sm" c="dimmed">
          {t('dataTable.range', { from: formatNumber(from), to: formatNumber(to), total: formatNumber(total), unit: total > 1 ? unit[1] : unit[0] })}
        </Text>
        {sortMode === 'client' && mode === 'server' && total > rows.length && sort && (
          <Tooltip label={t('dataTable.pageSortTooltip')}>
            <Text size="xs" c="orange.8">
              · {t('dataTable.pageSort')}
            </Text>
          </Tooltip>
        )}
      </Group>
      <Group gap="sm" wrap="wrap">
        {state && total > PAGE_SIZES[0] && (
          <Select
            aria-label={t('dataTable.rowsPerPage')}
            size="xs"
            w={120}
            data={PAGE_SIZES.map((n) => ({ value: String(n), label: t('dataTable.perPage', { n }) }))}
            value={String(limit)}
            onChange={(v) => v && state.setLimit(Number(v))}
            allowDeselect={false}
          />
        )}
        {state && pages > 1 && (
          <Pagination
            total={pages}
            value={page}
            onChange={state.setPage}
            radius="xl"
            size="sm"
            siblings={isPhone ? 0 : 1}
            getControlProps={(control) => ({
              'aria-label': control === 'previous' ? t('dataTable.previousPage') : control === 'next' ? t('dataTable.nextPage') : undefined,
            })}
          />
        )}
      </Group>
    </Group>
  );

  return (
    <Card p={0} className={classes.root}>
      {toolbarNode}
      {bulkBar}
      {Boolean(error) && data && (
        <Alert mx="md" mt="sm" color="orange" variant="light" icon={<IconAlertCircle size={16} />}>
          <Group justify="space-between" gap="xs">
            <Text size="sm">{t('dataTable.refreshError')}</Text>
            {onRetry && (
              <Button size="xs" variant="subtle" color="orange" onClick={onRetry}>
                {t('common.retry')}
              </Button>
            )}
          </Group>
        </Alert>
      )}
      {body}
      {footer}
    </Card>
  );
}

/** Petite liste de choix pour la barre d'outils (filtre). */
export function FilterSelect({
  label,
  value,
  onChange,
  data,
  w = 200,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  data: { value: string; label: string }[];
  w?: number;
}) {
  return (
    <Select
      aria-label={label}
      placeholder={label}
      data={[{ value: '', label }, ...data]}
      value={value}
      onChange={(v) => onChange(v ?? '')}
      allowDeselect={false}
      searchable={data.length > 8}
      w={{ base: '100%', xs: w }}
      comboboxProps={{ withinPortal: true }}
    />
  );
}
