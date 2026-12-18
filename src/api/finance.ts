// Console Super Admin : transactions (semences, achats, billets) et bilan financier.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from './client';
import type { Country, Paginated } from './types';

export type TxType = 'SEED' | 'PURCHASE' | 'TICKET' | 'INTERCESSOR_OFFERING';
export type TxStatus = 'INITIATED' | 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'EXPIRED' | 'REFUNDED';

export interface TxTarget {
  kind: 'TEACHING' | 'LIVE' | 'PRODUCTS' | 'INTERCESSOR' | 'NONE';
  id: string | null;
  title: string | null;
  quantity: number | null;
}

export interface TxRow {
  id: string;
  createdAt: string;
  paidAt: string | null;
  type: TxType;
  status: TxStatus;
  reference: string;
  receiptNumber: string | null;
  orderNumber: string | null;
  currencyCode: string;
  country: string;
  /** null pour une offrande à un intercesseur */
  organization: { id: string; name: string } | null;
  branch: { id: string; name: string } | null;
  beneficiary?: { kind: 'INTERCESSOR' | 'ORGANIZATION'; id: string; name: string } | null;
  intercessor?: { id: string; displayName: string } | null;
  payer: { id: string | null; name: string | null; phone: string | null } | null;
  target: TxTarget;
  amount: number;
  serviceFee: number;
  total: number;
  net: number;
  paymentMethod: { code: string; name: string; type: 'MOBILE_MONEY' | 'CARD' } | null;
}

export interface TxListParams {
  page: number;
  limit: number;
  type?: string;
  status?: string;
  organizationId?: string;
  country?: string;
  method?: string;
  from?: string;
  to?: string;
  q?: string;
  sort?: string;
  order?: 'asc' | 'desc';
}

const clean = <T extends object>(p: T) =>
  Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v === '' ? undefined : v])) as Record<string, string | number | undefined>;

export const useAdminTransactions = (params: TxListParams) =>
  useQuery({
    queryKey: ['admin', 'transactions', 'list', params],
    queryFn: () => api.get<Paginated<TxRow>>('/admin/transactions', clean(params)),
    placeholderData: keepPreviousData,
  });

export interface TxStats {
  bucket: 'day' | 'week' | 'month';
  byType: {
    currency: string;
    type: TxType;
    attempted: number;
    succeeded: number;
    failed: number;
    successRate: number | null;
    price: number;
    fee: number;
    total: number;
    net: number;
    payers: number;
    averageBasket: number;
  }[];
  byStatus: { currency: string; status: TxStatus; count: number; total: number }[];
  series: { bucket: string; currency: string; type: TxType; count: number; total: number }[];
  topMinistries: { currency: string; id: string; name: string; count: number; price: number; total: number }[];
  topTeachings: { currency: string; kind: 'TEACHING' | 'LIVE'; id: string; title: string; organization: string; count: number; price: number; total: number }[];
  topProducts: { currency: string; id: string; title: string; organization: string; quantity: number; orders: number; amount: number }[];
}

export type TxStatsParams = Omit<TxListParams, 'page' | 'limit' | 'sort' | 'order' | 'status'>;

export const useAdminTransactionStats = (params: TxStatsParams) =>
  useQuery({
    queryKey: ['admin', 'transactions', 'stats', params],
    queryFn: () => api.get<TxStats>('/admin/transactions/stats', clean(params)),
    placeholderData: keepPreviousData,
  });

export interface TxDetail extends TxRow {
  providerReference: string | null;
  message: string | null;
  failureReason: string | null;
  expiresAt: string | null;
  payer: { id: string | null; name: string | null; phone: string | null; email?: string | null } | null;
  timeline: { step: string; at: string | null; reached?: boolean }[];
  amounts: {
    price: number;
    serviceFee: number;
    serviceFeeRate: number | null;
    feeBearer: 'PAYER' | 'ORGANIZATION' | null;
    total: number;
    providerFeesPaidBy: 'PAYER' | 'PLATFORM' | null;
    providerFeeRate: number | null;
    providerFeeEstimate: number | null;
    providerFeeReported: number | null;
    ecclesifyEstimate: number | null;
    net: number;
    legacyCommission: { rate: number | null; amount: number | null } | null;
  };
  providerPayload: Record<string, unknown> | null;
  order: {
    id: string;
    number: string;
    status: string;
    total: number;
    items: { productTitle: string; variantName: string; quantity: number; unitPrice: number; lineTotal: number }[];
  } | null;
  ledgerEntries: {
    id: string;
    type: string;
    amount: number;
    description: string | null;
    createdAt: string;
    wallet: {
      ownerType: 'BRANCH' | 'PLATFORM' | 'INTERCESSOR';
      currencyCode: string;
      branch: { id: string; name: string } | null;
      intercessor?: { id: string; displayName: string } | null;
    };
  }[];
}

export const useAdminTransaction = (id: string | null) =>
  useQuery({
    queryKey: ['admin', 'transactions', 'detail', id],
    queryFn: () => api.get<TxDetail>(`/admin/transactions/${id}`),
    enabled: Boolean(id),
  });

// ── Bilan financier ─────────────────────────────

export interface TypeFigures {
  count: number;
  price: number;
  serviceFee: number;
  total: number;
}

export interface Figures {
  inflows: {
    count: number;
    price: number;
    payerFees: number;
    total: number;
    byType: Record<'SEED' | 'PURCHASE' | 'TICKET' | 'INTERCESSOR_OFFERING' | 'OTHER', TypeFigures>;
  };
  split: {
    ministries: number;
    /** Part nette des offrandes aux intercesseurs */
    intercessors: number;
    serviceFee: number;
    serviceFeeByPayers: number;
    serviceFeeByMinistries: number;
    providerEstimated: number;
    providerReported: number;
    providerReportedCount: number;
    ecclesifyEstimated: number;
    ecclesifyReported: number;
    withdrawalFees: number;
  };
  outflows: {
    withdrawalsPaid: { count: number; gross: number; fees: number; net: number };
    withdrawalsPending: { count: number; amount: number };
    refunds: number;
    adjustments: number;
    total: number;
  };
}

export interface Balances {
  ministries: { total: number; available: number; reserved: number };
  intercessors: { total: number; available: number; reserved: number };
  platform: { balance: number; providerShareEstimated: number; ecclesifyEstimated: number };
}

export interface MonthRow {
  month: string;
  inflows: number;
  seed: number;
  purchase: number;
  ticket: number;
  offering: number;
  price: number;
  payerFees: number;
  serviceFee: number;
  ministries: number;
  intercessors: number;
  providerEstimated: number;
  providerReported: number;
  ecclesifyEstimated: number;
  withdrawalFees: number;
  withdrawalsPaid: number;
  refunds: number;
  adjustments: number;
  outflows: number;
  ministriesBalance: number;
  ministriesReserved: number;
  intercessorsBalance: number;
  platformBalance: number;
  gap: number;
}

export interface CurrencyReport {
  currencyCode: string;
  currencySymbol: string;
  currencyDecimals: number;
  current: Figures;
  previous: Figures | null;
  balances: Balances;
  previousBalances: Balances | null;
  control: { inflows: number; outflows: number; balances: number; gap: number; ok: boolean };
  monthly: MonthRow[];
}

export interface FinanceReport {
  period: { from: string; to: string };
  previousPeriod: { from: string; to: string } | null;
  months: string[];
  currencies: CurrencyReport[];
}

export const useFinanceReport = (params: { from: string; to: string; compare: boolean }) =>
  useQuery({
    queryKey: ['admin', 'finance', 'report', params],
    queryFn: () => api.get<FinanceReport>('/admin/finance/report', { from: params.from, to: params.to, compare: params.compare }),
    placeholderData: keepPreviousData,
  });

/** Monnaies connues (symbole, décimales) d'après les pays, pour formater les montants des listes. */
export const useCurrencyFormats = () => {
  const countries = useQuery({
    queryKey: ['admin', 'countries'],
    queryFn: () => api.get<Country[]>('/admin/countries'),
    staleTime: 5 * 60_000,
  });
  const map = new Map<string, { currencySymbol: string; currencyDecimals: number }>();
  for (const c of countries.data ?? []) {
    if (!map.has(c.currencyCode)) map.set(c.currencyCode, { currencySymbol: c.currencySymbol, currencyDecimals: c.currencyDecimals });
  }
  return { countries: countries.data ?? [], currency: (code: string) => map.get(code) ?? code };
};
