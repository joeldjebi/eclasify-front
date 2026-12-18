// Semences, soldes et retraits : console du ministère (/organizations/:id/…) et console Super Admin (/admin/withdrawals).
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "./client";
import type { Paginated } from "./types";

export type WithdrawalStatus =
  | "REQUESTED"
  | "APPROVED"
  | "PROCESSING"
  | "PAID"
  | "REJECTED"
  | "FAILED"
  | "CANCELLED";
export type PayoutMethod = "MOBILE_MONEY" | "BANK_TRANSFER";

/** Statuts qui réservent encore le solde. */
export const ACTIVE_STATUSES: WithdrawalStatus[] = [
  "REQUESTED",
  "APPROVED",
  "PROCESSING",
];

// ── Console du ministère ──────────────────────

export interface BranchBalance {
  branchId: string;
  branchName: string;
  hasWallet: boolean;
  balance: number;
  available: number;
  reserved: number;
  receivedNet: number;
  hasActiveWithdrawal: boolean;
}

export interface OrgBalances {
  currencyCode: string;
  currencySymbol: string;
  currencyDecimals: number;
  minWithdrawalAmount: number | null;
  /** Frais de retrait du pays, en % du montant retiré (déduits du net versé) */
  withdrawalFeeRate: number;
  verified: boolean;
  totals: {
    balance: number;
    available: number;
    reserved: number;
    receivedNet: number;
  };
  branches: BranchBalance[];
}

export interface OrgSeedRow {
  id: string;
  reference: string;
  /** Prix de la semence (hors frais de service) */
  amount: number;
  /** Retiré du prix : frais de service pris en charge par le ministère, ou ancienne commission */
  commission: number;
  /** Frais de service de la semence, quel que soit le payeur */
  serviceFee: number;
  /** null : ancien paiement (commission) */
  feeBearer: 'PAYER' | 'ORGANIZATION' | null;
  /** Payé par le fidèle */
  total: number;
  net: number;
  currencyCode: string;
  paidAt: string;
  branchId: string;
  branch: string;
  target: string | null;
  payer: string | null;
}

export interface OrgWithdrawal {
  id: string;
  createdAt: string;
  branchId: string | null;
  branch: string | null;
  amount: number;
  /** Frais de retrait figés à la demande (0 pour un ancien retrait) */
  feeRate: number;
  feeAmount: number;
  /** Net versé = montant − frais */
  netAmount: number;
  currencyCode: string;
  status: WithdrawalStatus;
  method: PayoutMethod;
  provider: string | null;
  holderName: string;
  destination: string;
  note: string | null;
  reason: string | null;
  providerReference: string | null;
  paidAt: string | null;
}

export interface CreateWithdrawalBody {
  branchId: string;
  amount: number;
  method: PayoutMethod;
  provider: string;
  destination: string;
  holderName: string;
  note?: string;
}

export const orgMoneyKey = (orgId: string) =>
  ["organizations", orgId, "money"] as const;

export const useOrgBalances = (orgId: string, enabled = true) =>
  useQuery({
    queryKey: [...orgMoneyKey(orgId), "balances"],
    queryFn: () =>
      api.get<OrgBalances>(`/organizations/${orgId}/withdrawals/balances`),
    enabled,
  });

export interface OrgSeedParams {
  page: number;
  limit: number;
  q?: string;
  from?: string;
  to?: string;
  branchId?: string;
  sort?: string;
  order?: "asc" | "desc";
}

export const useOrgSeedHistory = (
  orgId: string,
  params: OrgSeedParams,
  enabled = true,
) =>
  useQuery({
    queryKey: [...orgMoneyKey(orgId), "seeds", params],
    queryFn: () =>
      api.get<Paginated<OrgSeedRow>>(`/organizations/${orgId}/seeds/history`, {
        ...params,
        q: params.q || undefined,
        from: params.from || undefined,
        to: params.to || undefined,
        branchId: params.branchId || undefined,
      }),
    placeholderData: keepPreviousData,
    enabled,
  });

export interface OrgWithdrawalParams {
  page: number;
  limit: number;
  status?: WithdrawalStatus | "";
  branchId?: string;
  from?: string;
  to?: string;
  sort?: string;
  order?: "asc" | "desc";
}

export const useOrgWithdrawals = (
  orgId: string,
  params: OrgWithdrawalParams,
  enabled = true,
) =>
  useQuery({
    queryKey: [...orgMoneyKey(orgId), "withdrawals", params],
    queryFn: () =>
      api.get<Paginated<OrgWithdrawal>>(`/organizations/${orgId}/withdrawals`, {
        ...params,
        status: params.status || undefined,
        branchId: params.branchId || undefined,
        from: params.from || undefined,
        to: params.to || undefined,
      }),
    placeholderData: keepPreviousData,
    enabled,
  });

// ── Console Super Admin ───────────────────────

interface Person {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
}

export interface AdminWithdrawal {
  id: string;
  createdAt: string;
  status: WithdrawalStatus;
  amount: number;
  /** Frais de retrait figés à la demande (0 pour un ancien retrait) */
  feeRate: number;
  feeAmount: number;
  /** Net à verser = montant − frais */
  netAmount: number;
  currencyCode: string;
  method: PayoutMethod;
  provider: string | null;
  destination: string;
  holderName: string;
  note: string | null;
  reason: string | null;
  providerReference: string | null;
  approvedAt: string | null;
  paidAt: string | null;
  closedAt: string | null;
  organization: {
    id: string;
    name: string;
    country: { iso2: string; name: string };
  } | null;
  branch: { id: string; name: string } | null;
  /** BRANCH (ministère) ou INTERCESSOR */
  ownerType?: "BRANCH" | "INTERCESSOR";
  /** « Intercesseur <nom> » ou le ministère */
  beneficiary?: string;
  intercessor?: {
    id: string;
    displayName: string;
    status: string;
    country: { iso2: string; name: string } | string;
    kycStatus: "PENDING" | "VERIFIED" | "REJECTED" | null;
    kyc: { id: string; status: "PENDING" | "VERIFIED" | "REJECTED"; fullName: string } | null;
  } | null;
  requestedBy: Person;
}

export interface AdminWithdrawalDetail extends AdminWithdrawal {
  approvedBy: Person | null;
  paidBy: Person | null;
  closedBy: Person | null;
  wallet: { balance: number; available: number; reserved: number };
  ledger: {
    id: string;
    type: string;
    amount: number;
    description: string | null;
    createdAt: string;
  }[];
  previous: {
    id: string;
    amount: number;
    feeAmount: number;
    netAmount: number;
    status: WithdrawalStatus;
    createdAt: string;
    paidAt: string | null;
    providerReference: string | null;
    failureReason: string | null;
  }[];
}

export const adminWithdrawalsKey = ["admin", "withdrawals"] as const;

export interface AdminWithdrawalParams {
  page: number;
  limit: number;
  status?: WithdrawalStatus | "";
  organizationId?: string;
  /** BRANCH : ministères ; INTERCESSOR : intercesseurs ; vide : tous */
  owner?: "BRANCH" | "INTERCESSOR" | "";
  country?: string;
  from?: string;
  to?: string;
  q?: string;
  sort?: string;
  order?: "asc" | "desc";
}

export const useAdminWithdrawals = (params: AdminWithdrawalParams) =>
  useQuery({
    queryKey: [...adminWithdrawalsKey, "list", params],
    queryFn: () =>
      api.get<Paginated<AdminWithdrawal>>("/admin/withdrawals", {
        ...params,
        status: params.status || undefined,
        organizationId: params.organizationId || undefined,
        owner: params.owner || undefined,
        country: params.country || undefined,
        from: params.from || undefined,
        to: params.to || undefined,
        q: params.q || undefined,
      }),
    placeholderData: keepPreviousData,
  });

export const useAdminWithdrawal = (id: string | null) =>
  useQuery({
    queryKey: [...adminWithdrawalsKey, "detail", id],
    queryFn: () => api.get<AdminWithdrawalDetail>(`/admin/withdrawals/${id}`),
    enabled: Boolean(id),
  });

export const usePendingWithdrawals = () =>
  useQuery({
    queryKey: [...adminWithdrawalsKey, "pending-count"],
    queryFn: () =>
      api.get<{ count: number; requested: number; approved: number }>(
        "/admin/withdrawals/pending-count",
      ),
    refetchInterval: 2 * 60_000,
    staleTime: 30_000,
  });

/** Ton de pastille par statut (libellés : français en dur côté SA, traduits côté ministère). */
export const withdrawalColor: Record<WithdrawalStatus, string> = {
  REQUESTED: "yellow",
  APPROVED: "blue",
  PROCESSING: "blue",
  PAID: "green",
  REJECTED: "red",
  FAILED: "red",
  CANCELLED: "gray",
};

/** Branches dont on peut retirer le solde (portefeuille, aucune demande en cours, minimum atteint). */
export function eligibleBranches(b: OrgBalances) {
  return b.branches.filter(
    (x) =>
      x.hasWallet &&
      !x.hasActiveWithdrawal &&
      x.available > 0 &&
      x.available >= (b.minWithdrawalAmount ?? 0),
  );
}
