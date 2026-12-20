// Serviteurs de Dieu (profils sans église) : console Super Admin (/admin/servants, /admin/servant-types).
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "./client";

export type ServantStatus = "PENDING" | "VERIFIED" | "REJECTED" | "SUSPENDED";
export type ServantSuspensionReason = "ADMIN" | "CHURCH_ROLE";
export type ServantKycStatus = "PENDING" | "VERIFIED" | "REJECTED";

export const adminServantsKey = ["admin", "servants"] as const;
export const adminServantTypesKey = ["admin", "servant-types"] as const;

export const servantStatus: Record<ServantStatus, { label: string; color: string }> = {
  PENDING: { label: "En attente", color: "yellow" },
  VERIFIED: { label: "Validé", color: "green" },
  REJECTED: { label: "Refusé", color: "red" },
  SUSPENDED: { label: "Suspendu", color: "gray" },
};

export const servantKycStatus: Record<ServantKycStatus, { label: string; color: string }> = {
  PENDING: { label: "À examiner", color: "yellow" },
  VERIFIED: { label: "Vérifiée", color: "green" },
  REJECTED: { label: "Refusée", color: "red" },
};

export type ServantCounts = Record<ServantStatus, number>;

/* ───────── Types ───────── */

export interface AdminServantType {
  id: string;
  slug: string;
  name: string;
  nameEn: string | null;
  namePlural: string;
  namePluralEn: string | null;
  iconKey: string;
  sortOrder: number;
  isActive: boolean;
  counts: ServantCounts;
  total: number;
}

export interface AdminServantTypeInput {
  name: string;
  nameEn: string | null;
  namePlural: string;
  namePluralEn: string | null;
  iconKey: string;
  isActive: boolean;
  slug?: string;
}

export const useAdminServantTypes = () =>
  useQuery({
    queryKey: adminServantTypesKey,
    queryFn: () => api.get<AdminServantType[]>("/admin/servant-types"),
  });

/* ───────── Serviteurs ───────── */

export interface ServantUser {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  email: string | null;
}

export interface ServantIdentity {
  status: ServantKycStatus | null;
  /** SERVANT : envoyée par le serviteur ; INTERCESSOR : reprise de son identité d'intercesseur */
  source: "SERVANT" | "INTERCESSOR" | null;
  note: string | null;
}

export interface AdminServant {
  id: string;
  slug: string;
  displayName: string;
  photoUrl: string | null;
  city: string | null;
  status: ServantStatus;
  suspensionReason: ServantSuspensionReason | null;
  reactivationRequestedAt: string | null;
  profileUpdatedAt: string | null;
  createdAt: string;
  verifiedAt: string | null;
  type: { id: string; slug: string; name: string };
  country: { iso2: string; name: string };
  user: ServantUser;
  identity: ServantIdentity;
  reportsCount: number;
  followers: number;
}

export interface AdminServantList {
  items: AdminServant[];
  total: number;
  counts: ServantCounts;
  page: number;
  limit: number;
}

export interface AdminServantDetail {
  id: string;
  slug: string;
  displayName: string;
  bio: string;
  photoUrl: string | null;
  city: string | null;
  links: Record<string, string>;
  status: ServantStatus;
  verificationNote: string | null;
  verifiedAt: string | null;
  suspendedAt: string | null;
  suspensionReason: ServantSuspensionReason | null;
  reactivationRequestedAt: string | null;
  noChurchDeclaredAt: string | null;
  profileUpdatedAt: string | null;
  createdAt: string;
  type: { id: string; slug: string; name: string };
  country: { iso2: string; name: string };
  user: ServantUser;
  followers: number;
  suspendedForChurch: { id: string; name: string } | null;
  currentChurch: { id: string; name: string } | null;
  identity: ServantIdentity;
  kyc: {
    id: string;
    status: ServantKycStatus;
    fullName: string;
    idType: string | null;
    /** Libellé français du type de pièce (ex. « Passeport ») */
    idTypeLabel?: string | null;
    idNumber: string;
    selfieUrl: string | null;
    note: string | null;
    submittedAt: string | null;
    reviewedAt: string | null;
    reviewedBy: ServantUser | null;
  } | null;
  similarPreachers: {
    id: string;
    name: string;
    phone: string | null;
    churches: { id: string; name: string }[];
  }[];
  reports: {
    id: string;
    reason: string;
    createdAt: string;
    reporter: { id: string; firstName: string | null; lastName: string | null };
  }[];
}

export interface AdminServantParams {
  page: number;
  limit: number;
  status?: ServantStatus | "";
  q?: string;
  typeId?: string;
  reported?: boolean;
}

export const useAdminServants = (params: AdminServantParams) =>
  useQuery({
    queryKey: [...adminServantsKey, "list", params],
    queryFn: () =>
      api.get<AdminServantList>("/admin/servants", {
        page: params.page,
        limit: params.limit,
        status: params.status || undefined,
        q: params.q || undefined,
        typeId: params.typeId || undefined,
        reported: params.reported ? "true" : undefined,
      }),
    placeholderData: keepPreviousData,
  });

export const useAdminServant = (id: string | null) =>
  useQuery({
    queryKey: [...adminServantsKey, "detail", id],
    queryFn: () => api.get<AdminServantDetail>(`/admin/servants/${id}`),
    enabled: Boolean(id),
  });

export const updateServantStatus = (
  id: string,
  body: { status: "VERIFIED" | "REJECTED" | "SUSPENDED"; note?: string; typeId?: string },
) => api.patch<AdminServantDetail>(`/admin/servants/${id}/status`, body);

export const rejectServantKyc = (id: string, note: string) =>
  api.post<unknown>(`/admin/servants/${id}/kyc/reject`, { note });
