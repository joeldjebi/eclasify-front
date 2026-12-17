// Boutique : console du ministère (/organizations/:orgId/shop/…) et console Super Admin (/admin/shop/…).
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from './client';
import type { Paginated } from './types';

export type ProductCategory = 'BOOK' | 'MAGAZINE' | 'MUSIC' | 'BIBLE' | 'CLOTHING' | 'OTHER';
export type ProductStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type OrderStatus = 'PENDING_PAYMENT' | 'PAID' | 'READY' | 'PICKED_UP' | 'CANCELLED' | 'EXPIRED';

export const PRODUCT_CATEGORIES: ProductCategory[] = ['BOOK', 'MAGAZINE', 'MUSIC', 'BIBLE', 'CLOTHING', 'OTHER'];
export const PRODUCT_STATUSES: ProductStatus[] = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];
export const ORDER_STATUSES: OrderStatus[] = ['PENDING_PAYMENT', 'PAID', 'READY', 'PICKED_UP', 'CANCELLED', 'EXPIRED'];
export const MAX_PRODUCT_IMAGES = 6;

export const productStatusColor: Record<ProductStatus, string> = { DRAFT: 'gray', PUBLISHED: 'green', ARCHIVED: 'dark' };
export const orderStatusColor: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'yellow',
  PAID: 'blue',
  READY: 'teal',
  PICKED_UP: 'green',
  CANCELLED: 'red',
  EXPIRED: 'gray',
};

// ── Produits (ministère) ──

export interface ShopProductRow {
  id: string;
  title: string;
  category: ProductCategory;
  status: ProductStatus;
  isHidden: boolean;
  hiddenReason: string | null;
  image: string | null;
  maxPerOrder: number | null;
  priceMin: number | null;
  variantCount: number;
  /** Stock des branches que l'utilisateur gère */
  available: number;
  reserved: number;
  createdAt: string;
  updatedAt: string;
  currencyCode: string;
  currencySymbol: string;
}

export interface ShopVariant {
  id: string;
  name: string;
  price: number;
  isActive: boolean;
  position: number;
}

export interface ShopProduct {
  id: string;
  organizationId: string;
  title: string;
  description: string | null;
  category: ProductCategory;
  status: ProductStatus;
  /** Liens de lecture, dans l'ordre (la première est la principale) */
  images: string[];
  /** Clés de stockage, dans le même ordre : à renvoyer à l'enregistrement */
  imageKeys: string[];
  maxPerOrder: number | null;
  isHidden: boolean;
  hiddenAt: string | null;
  hiddenReason: string | null;
  variants: ShopVariant[];
  teachings: { id: string; title: string }[];
  series: { id: string; title: string }[];
  currencyCode: string;
  currencySymbol: string;
}

export interface ShopProductInput {
  title: string;
  description?: string | null;
  category: ProductCategory;
  images: string[];
  maxPerOrder?: number | null;
  teachingIds: string[];
  seriesIds: string[];
}

export interface ShopStock {
  productId: string;
  variants: {
    id: string;
    name: string;
    isActive: boolean;
    branches: { branchId: string; branchName: string; city: string | null; quantity: number; reserved: number }[];
  }[];
}

export interface ShopStats {
  toPrepare: number;
  ready: number;
  monthRevenue: number;
  monthOrders: number;
  monthPickedUp: number;
  currencyCode: string | null;
  currencySymbol: string | null;
}

// ── Commandes ──

export interface ShopOrderItem {
  id: string;
  productId: string;
  variantId: string;
  productTitle: string;
  variantName: string;
  image: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface ShopOrder {
  id: string;
  number: string;
  status: OrderStatus;
  organization: { id: string; name: string; slug: string };
  branch: { id: string; name: string; city: string | null; address: string | null };
  items: ShopOrderItem[];
  subtotal: number;
  serviceFee: number;
  total: number;
  currencyCode: string;
  currencySymbol: string;
  currencyDecimals: number;
  receiptNumber: string | null;
  createdAt: string;
  paidAt: string | null;
  readyAt: string | null;
  pickedUpAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  buyer: { id: string; firstName: string | null; lastName: string | null; phone: string | null };
}

export interface PickupResult {
  order: ShopOrder;
  buyer: ShopOrder['buyer'];
}

export interface OrderListParams {
  page: number;
  limit: number;
  status?: OrderStatus | '';
  branchId?: string;
  organizationId?: string;
  from?: string;
  to?: string;
  q?: string;
  sort?: string;
  order?: string;
}

// ── Super Admin ──

export interface AdminShopProduct {
  id: string;
  title: string;
  category: ProductCategory;
  status: ProductStatus;
  image: string | null;
  organization: { id: string; name: string; slug: string };
  priceMin: number | null;
  isHidden: boolean;
  hiddenAt: string | null;
  hiddenReason: string | null;
  hiddenBy: { id: string; firstName: string | null; lastName: string | null } | null;
  createdAt: string;
}

export const shopKey = (orgId: string) => ['organizations', orgId, 'shop'] as const;
export const adminShopKey = ['admin', 'shop'] as const;

export const useShopStats = (orgId: string, enabled = true) =>
  useQuery({
    queryKey: [...shopKey(orgId), 'stats'],
    queryFn: () => api.get<ShopStats>(`/organizations/${orgId}/shop/stats`),
    enabled,
  });

export const useShopProduct = (orgId: string, productId: string | undefined) =>
  useQuery({
    queryKey: [...shopKey(orgId), 'product', productId],
    queryFn: () => api.get<ShopProduct>(`/organizations/${orgId}/shop/products/${productId}`),
    enabled: Boolean(productId),
  });

export const useShopStock = (orgId: string, productId: string | undefined) =>
  useQuery({
    queryKey: [...shopKey(orgId), 'stock', productId],
    queryFn: () => api.get<ShopStock>(`/organizations/${orgId}/shop/products/${productId}/stock`),
    enabled: Boolean(productId),
  });

export const useShopOrders = (orgId: string | null, params: OrderListParams, enabled = true) =>
  useQuery({
    queryKey: orgId ? [...shopKey(orgId), 'orders', params] : [...adminShopKey, 'orders', params],
    queryFn: () =>
      api.get<Paginated<ShopOrder>>(orgId ? `/organizations/${orgId}/shop/orders` : '/admin/shop/orders', { ...params }),
    placeholderData: keepPreviousData,
    enabled,
  });

/** « Au » (jour choisi, inclus) → borne exclue envoyée à l'API : minuit du lendemain. */
export function exclusiveEnd(day: string): string | undefined {
  if (!day) return undefined;
  const d = new Date(`${day}T00:00:00`);
  if (Number.isNaN(d.getTime())) return undefined;
  d.setDate(d.getDate() + 1);
  return d.toISOString();
}

export function inclusiveStart(day: string): string | undefined {
  if (!day) return undefined;
  const d = new Date(`${day}T00:00:00`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** Quantité totale d'une commande. */
export const orderQuantity = (o: Pick<ShopOrder, 'items'>) => o.items.reduce((n, i) => n + i.quantity, 0);

/** Résumé de l'article : premier article, « +n » s'il y en a d'autres. */
export function orderItemSummary(o: Pick<ShopOrder, 'items'>) {
  const first = o.items[0];
  if (!first) return '';
  const name = first.variantName ? `${first.productTitle} · ${first.variantName}` : first.productTitle;
  return o.items.length > 1 ? `${name} +${o.items.length - 1}` : name;
}
