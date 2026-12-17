import { Alert, Button, Card, Group, NumberInput, Select, Stack, Tabs, Text, TextInput, Textarea, Title } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconAlertCircle, IconArchive, IconArrowLeft, IconEyeOff, IconSend, IconTrash } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { api } from '@/api/client';
import { friendlyError } from '@/api/errors';
import { useMyOrganizations } from '@/api/hooks';
import {
  PRODUCT_CATEGORIES,
  type ProductCategory,
  type ShopProduct,
  productStatusColor,
  shopKey,
  useShopProduct,
  useShopStats,
} from '@/api/shop';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { useT } from '@/i18n';
import { useOrg } from '@/layouts/OrgContext';
import { notifyError, notifySuccess } from '@/utils/notify';
import { type Link as LinkItem, SeriesLinkPicker, TeachingLinkPicker } from './shop/LinkPicker';
import { ProductImages, type ProductImage } from './shop/ProductImages';
import { StockPanel } from './shop/StockPanel';
import { type VariantRow, newVariantKey } from './shop/variantRows';
import { VariantsEditor } from './shop/VariantsEditor';

const rowsFromProduct = (p: ShopProduct): VariantRow[] =>
  p.variants.map((v) => ({ key: v.id, id: v.id, name: v.name, price: v.price, isActive: v.isActive }));

type Action = 'save' | 'publish' | 'unpublish' | 'archive' | 'delete';

/** Fiche produit (création, modification, stock). Seul l'administrateur du ministère modifie la fiche. */
export function ShopProductPage() {
  const { org } = useOrg();
  const { productId } = useParams();
  const mine = useMyOrganizations();
  const product = useShopProduct(org.id, productId);
  // Change après chaque enregistrement : le formulaire repart des données du serveur
  const [version, setVersion] = useState(0);
  const base = `/o/${org.id}/shop`;
  const roles = mine.data?.find((m) => m.id === org.id)?.roles ?? [];
  const canReadCatalog = org.isOrgAdmin || roles.some((r) => r.role === 'BRANCH_ADMIN');

  if (mine.isLoading) return <LoadingState />;
  if (!canReadCatalog || (!productId && !org.isOrgAdmin)) return <Navigate to={base} replace />;
  if (productId && product.isLoading) return <LoadingState />;
  if (productId && product.error) return <ErrorState error={product.error} onRetry={() => void product.refetch()} />;
  return <ProductForm key={`${productId ?? 'new'}-${version}`} product={product.data} onReload={() => setVersion((v) => v + 1)} />;
}

function ProductForm({ product: p, onReload }: { product: ShopProduct | undefined; onReload: () => void }) {
  const { org } = useOrg();
  const { t } = useT();
  const productId = p?.id;
  const isNew = !p;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const canEdit = org.isOrgAdmin;
  const base = `/o/${org.id}/shop`;
  const stats = useShopStats(org.id, isNew);

  const [title, setTitle] = useState(p?.title ?? '');
  const [description, setDescription] = useState(p?.description ?? '');
  const [category, setCategory] = useState<ProductCategory | null>(p?.category ?? 'BOOK');
  const [images, setImages] = useState<ProductImage[]>(() => (p ? p.imageKeys.map((key, i) => ({ key, url: p.images[i] })) : []));
  const [maxPerOrder, setMaxPerOrder] = useState<number | string>(p?.maxPerOrder ?? '');
  const [variants, setVariants] = useState<VariantRow[]>(() =>
    p ? rowsFromProduct(p) : [{ key: newVariantKey(), name: 'Standard', price: '', isActive: true }],
  );
  const [teachings, setTeachings] = useState<LinkItem[]>(p?.teachings ?? []);
  const [series, setSeries] = useState<LinkItem[]>(p?.series ?? []);
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState<string[]>([]);

  const tab = (params.get('tab') ?? (canEdit ? 'details' : 'stock')) === 'stock' ? 'stock' : 'details';
  const currency = p?.currencySymbol ?? stats.data?.currencySymbol ?? org.country.currencyCode;
  const refresh = () => queryClient.invalidateQueries({ queryKey: shopKey(org.id) });

  /** Contrôles avant envoi : liste des champs à corriger (affichée en clair). */
  const validate = (): string[] => {
    const problems: string[] = [];
    if (title.trim().length < 2) problems.push(t('shop.product.errTitle'));
    if (!category) problems.push(t('shop.product.errCategory'));
    if (images.length === 0) problems.push(t('shop.product.errImages'));
    const rows = variants;
    if (rows.length === 0 || rows.some((v) => !v.name.trim() || !(Number(v.price) > 0))) problems.push(t('shop.product.errVariants'));
    if (!rows.some((v) => v.isActive)) problems.push(t('shop.product.errActiveVariant'));
    return problems;
  };

  /** Enregistre la fiche et les variantes ; renvoie l'identifiant du produit. */
  const persist = async (): Promise<string> => {
    const body = {
      title: title.trim(),
      description: description.trim() ? description.trim() : isNew ? undefined : null,
      category: category!,
      images: images.map((i) => i.key),
      maxPerOrder: maxPerOrder === '' ? (isNew ? undefined : null) : Number(maxPerOrder),
      teachingIds: teachings.map((x) => x.id),
      seriesIds: series.map((x) => x.id),
    };
    if (isNew) {
      const created = await api.post<ShopProduct>(`/organizations/${org.id}/shop/products`, {
        ...body,
        variants: variants.map((v) => ({ name: v.name.trim(), price: Number(v.price) })),
      });
      return created.id;
    }
    const id = productId!;
    await api.patch<ShopProduct>(`/organizations/${org.id}/shop/products/${id}`, body);
    // Variantes : ajouts, puis modifications, puis suppressions (état local mis à jour à chaque étape réussie)
    let rows = variants;
    const server = new Map((p?.variants ?? []).map((v) => [v.id, v]));
    const set = (next: VariantRow[]) => {
      rows = next;
      setVariants(next);
    };
    for (const r of rows.filter((x) => !x.id)) {
      const updated = await api.post<ShopProduct>(`/organizations/${org.id}/shop/products/${id}/variants`, { name: r.name.trim(), price: Number(r.price) });
      const created = updated.variants.find((v) => !server.has(v.id) && !rows.some((x) => x.id === v.id));
      set(rows.map((x) => (x.key === r.key ? { ...x, id: created?.id ?? x.id } : x)));
      if (created) server.set(created.id, created);
    }
    for (const r of rows.filter((x) => x.id)) {
      const before = server.get(r.id!);
      const change: Record<string, unknown> = {};
      if (before && before.name !== r.name.trim()) change.name = r.name.trim();
      if (before && before.price !== Number(r.price)) change.price = Number(r.price);
      if (before && before.isActive !== r.isActive) change.isActive = r.isActive;
      if (Object.keys(change).length) await api.patch(`/organizations/${org.id}/shop/products/${id}/variants/${r.id}`, change);
    }
    for (const sv of p?.variants ?? []) {
      if (!rows.some((r) => r.id === sv.id)) await api.delete(`/organizations/${org.id}/shop/products/${id}/variants/${sv.id}`);
    }
    return id;
  };

  const run = async (action: Action) => {
    setError(null);
    setMissing([]);
    if (action === 'save' || action === 'publish') {
      const problems = validate();
      if (problems.length) {
        setMissing(problems);
        return;
      }
    }
    setBusy(action);
    try {
      let id = productId;
      if (action === 'save' || action === 'publish') {
        id = await persist();
        if (action === 'publish') await api.post(`/organizations/${org.id}/shop/products/${id}/publish`);
      } else if (action === 'unpublish' || action === 'archive') {
        await api.post(`/organizations/${org.id}/shop/products/${id}/${action}`);
      } else {
        await api.delete(`/organizations/${org.id}/shop/products/${id}`);
        await refresh();
        notifySuccess(t('shop.product.deleted'));
        navigate(base);
        return;
      }
      await refresh();
      notifySuccess(t(`shop.product.done.${action}`));
      if (isNew) navigate(`${base}/products/${id}?tab=stock`, { replace: true });
      else onReload(); // repart des données du serveur (identifiants des nouvelles variantes, statut)
    } catch (e) {
      const message = friendlyError(e);
      setError(message);
      notifyError(e);
      if (!isNew) {
        await refresh();
        // Garde la saisie en cours : seules les variantes déjà traitées sont à jour dans l'état local
      }
    } finally {
      setBusy(null);
    }
  };

  const confirmAction = (action: 'unpublish' | 'archive' | 'delete') =>
    modals.openConfirmModal({
      title: t(`shop.product.confirm.${action}.title`),
      children: <Text size="sm">{t(`shop.product.confirm.${action}.text`)}</Text>,
      centered: true,
      labels: { confirm: t(`shop.product.confirm.${action}.confirm`), cancel: t('common.cancel') },
      confirmProps: { color: action === 'delete' ? 'red' : undefined },
      onConfirm: () => void run(action),
    });

  const status = p?.status;
  const anyBusy = busy !== null;

  const details = (
    <Stack gap="lg">
      {p?.isHidden && (
        <Alert color="orange" variant="light" radius="lg" icon={<IconEyeOff size={18} />} title={t('shop.product.hiddenTitle')}>
          {t('shop.product.hiddenText', { reason: p.hiddenReason ?? '—' })}
        </Alert>
      )}
      {!canEdit && (
        <Alert color="blue" variant="light" radius="lg">
          {t('shop.product.readOnly')}
        </Alert>
      )}
      <Card withBorder radius="lg" p="lg">
        <Title order={4} mb="md">
          {t('shop.product.sectionPhotos')}
        </Title>
        <ProductImages orgId={org.id} value={images} onChange={setImages} disabled={!canEdit} />
      </Card>
      <Card withBorder radius="lg" p="lg">
        <Title order={4} mb="md">
          {t('shop.product.sectionInfo')}
        </Title>
        <Stack gap="md">
          <TextInput label={t('shop.product.title')} value={title} onChange={(e) => setTitle(e.currentTarget.value)} maxLength={160} required disabled={!canEdit} />
          <Textarea
            label={t('shop.product.description')}
            value={description}
            onChange={(e) => setDescription(e.currentTarget.value)}
            maxLength={5000}
            autosize
            minRows={3}
            maxRows={10}
            disabled={!canEdit}
          />
          <Group grow align="flex-start">
            <Select
              label={t('shop.product.category')}
              data={PRODUCT_CATEGORIES.map((c) => ({ value: c, label: t(`shop.category.${c}`) }))}
              value={category}
              onChange={(v) => setCategory(v as ProductCategory | null)}
              allowDeselect={false}
              required
              disabled={!canEdit}
            />
            <NumberInput
              label={t('shop.product.maxPerOrder')}
              description={t('shop.product.maxPerOrderHelp')}
              value={maxPerOrder}
              onChange={setMaxPerOrder}
              min={1}
              max={100}
              allowDecimal={false}
              disabled={!canEdit}
            />
          </Group>
        </Stack>
      </Card>
      <Card withBorder radius="lg" p="lg">
        <Title order={4} mb="md">
          {t('shop.product.sectionVariants')}
        </Title>
        <VariantsEditor rows={variants} onChange={setVariants} currency={currency} disabled={!canEdit} />
      </Card>
      <Card withBorder radius="lg" p="lg">
        <Title order={4} mb="xs">
          {t('shop.product.sectionLinks')}
        </Title>
        <Text size="sm" c="dimmed" mb="md">
          {t('shop.product.linksHelp')}
        </Text>
        <Stack gap="md">
          <TeachingLinkPicker orgId={org.id} value={teachings} onChange={setTeachings} disabled={!canEdit} />
          <SeriesLinkPicker orgId={org.id} value={series} onChange={setSeries} disabled={!canEdit} />
        </Stack>
      </Card>
      {missing.length > 0 && (
        <Alert color="orange" variant="light" radius="lg" icon={<IconAlertCircle size={18} />} title={t('shop.product.toFix')}>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </Alert>
      )}
      {error && (
        <Alert color="orange" variant="light" radius="lg" icon={<IconAlertCircle size={18} />}>
          {error}
        </Alert>
      )}
      {canEdit && (
        <Group justify="space-between" wrap="wrap">
          <Group gap="sm">
            {!isNew && (
              <Button variant="subtle" color="red" leftSection={<IconTrash size={16} />} disabled={anyBusy} onClick={() => confirmAction('delete')}>
                {t('shop.product.delete')}
              </Button>
            )}
            {status && status !== 'ARCHIVED' && (
              <Button variant="default" leftSection={<IconArchive size={16} />} disabled={anyBusy} onClick={() => confirmAction('archive')}>
                {t('shop.product.archive')}
              </Button>
            )}
            {status === 'PUBLISHED' && (
              <Button variant="default" leftSection={<IconEyeOff size={16} />} disabled={anyBusy} onClick={() => confirmAction('unpublish')}>
                {t('shop.product.unpublish')}
              </Button>
            )}
          </Group>
          <Group gap="sm">
            <Button variant="default" loading={busy === 'save'} disabled={anyBusy && busy !== 'save'} onClick={() => void run('save')}>
              {status === 'PUBLISHED' ? t('common.saveChanges') : t('shop.product.saveDraft')}
            </Button>
            {status !== 'PUBLISHED' && (
              <Button leftSection={<IconSend size={16} />} loading={busy === 'publish'} disabled={anyBusy && busy !== 'publish'} onClick={() => void run('publish')}>
                {t('shop.product.publish')}
              </Button>
            )}
          </Group>
        </Group>
      )}
    </Stack>
  );

  return (
    <>
      <Button component={Link} to={base} variant="subtle" size="xs" leftSection={<IconArrowLeft size={14} />} mt="md" px={0}>
        {t('shop.product.back')}
      </Button>
      <PageHeader
        title={isNew ? t('shop.product.newTitle') : title || p?.title || ''}
        description={isNew ? t('shop.product.newDescription') : undefined}
        actions={status && <StatusBadge dot value={{ label: t(`shop.productStatus.${status}`), color: productStatusColor[status] }} />}
      />
      {isNew ? (
        details
      ) : (
        <Tabs
          value={tab}
          onChange={(v) =>
            setParams(
              (q) => {
                q.set('tab', v === 'stock' ? 'stock' : 'details');
                return q;
              },
              { replace: true },
            )
          }
        >
          <Tabs.List mb="md">
            <Tabs.Tab value="details">{t('shop.product.tabDetails')}</Tabs.Tab>
            <Tabs.Tab value="stock">{t('shop.product.tabStock')}</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="details">{details}</Tabs.Panel>
          <Tabs.Panel value="stock">
            <StockPanel orgId={org.id} productId={productId} />
          </Tabs.Panel>
        </Tabs>
      )}
    </>
  );
}
