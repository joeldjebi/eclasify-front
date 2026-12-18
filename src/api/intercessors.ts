// Intercesseurs : console Super Admin (/admin/intercessors). Le SA ne voit jamais le texte des demandes.
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "./client";
import type { Paginated } from "./types";

export type IntercessorStatus = "PENDING" | "VERIFIED" | "REJECTED" | "SUSPENDED";

export const adminIntercessorsKey = ["admin", "intercessors"] as const;

export interface AdminIntercessor {
  id: string;
  displayName: string;
  photoUrl: string | null;
  status: IntercessorStatus;
  verificationNote: string | null;
  verifiedAt: string | null;
  suspendedAt: string | null;
  profileUpdatedAt: string | null;
  createdAt: string;
  user: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    phone: string | null;
    email: string | null;
  };
  country: { iso2: string; name: string };
  organization: { id: string; name: string } | null;
  reportsCount: number;
  activeCommitments: number;
}

export interface AdminIntercessorDetail extends AdminIntercessor {
  bio: string;
  country: { iso2: string; name: string; timezone: string };
  stats: {
    commitments: { ACTIVE: number; COMPLETED: number; WITHDRAWN: number };
    checkIns: number;
    /** Assiduité en % (null : aucun créneau échu) */
    attendanceRate: number | null;
    attendance: {
      plannedSlots: number;
      dueSlots: number;
      prayedSlots: number;
      missedSlots: number;
      rate: number | null;
    };
  };
  reports: {
    id: string;
    reason: string;
    createdAt: string;
    reporter: { id: string; firstName: string | null; lastName: string | null };
  }[];
}

export interface AdminIntercessorParams {
  page: number;
  limit: number;
  status?: IntercessorStatus | "";
  q?: string;
  country?: string;
  sort?: string;
  order?: "asc" | "desc";
}

export const useAdminIntercessors = (params: AdminIntercessorParams) =>
  useQuery({
    queryKey: [...adminIntercessorsKey, "list", params],
    queryFn: () =>
      api.get<Paginated<AdminIntercessor>>("/admin/intercessors", {
        ...params,
        status: params.status || undefined,
        q: params.q || undefined,
        country: params.country || undefined,
      }),
    placeholderData: keepPreviousData,
  });

export const useAdminIntercessor = (id: string | null) =>
  useQuery({
    queryKey: [...adminIntercessorsKey, "detail", id],
    queryFn: () => api.get<AdminIntercessorDetail>(`/admin/intercessors/${id}`),
    enabled: Boolean(id),
  });

export const updateIntercessorStatus = (
  id: string,
  body: { status: "VERIFIED" | "REJECTED" | "SUSPENDED"; note?: string },
) => api.patch<AdminIntercessorDetail>(`/admin/intercessors/${id}/status`, body);

export const intercessorStatus: Record<
  IntercessorStatus,
  { label: string; color: string }
> = {
  PENDING: { label: "En attente", color: "yellow" },
  VERIFIED: { label: "Validé", color: "green" },
  REJECTED: { label: "Refusé", color: "red" },
  SUSPENDED: { label: "Suspendu", color: "gray" },
};

export interface AdminPrayerPenalty {
  id: string;
  reason: string;
  until: string;
  createdAt: string;
  user: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    phone: string | null;
  };
}

export const useAdminPrayerPenalties = (params: { page: number; limit: number }) =>
  useQuery({
    queryKey: ["prayer", "admin-penalties", params],
    queryFn: () => api.get<Paginated<AdminPrayerPenalty>>("/admin/prayer/penalties", params),
    placeholderData: keepPreviousData,
  });
