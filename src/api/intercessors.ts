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
  kycStatus?: KycStatus | null;
  kycId?: string | null;
  wallet?: {
    currency?: string;
    currencySymbol?: string;
    balance: number;
    available: number;
    reserved?: number;
    pending?: number;
    totalReceived: number;
  } | null;
  reports: {
    id: string;
    reason: string;
    createdAt: string;
    reporter: { id: string; firstName: string | null; lastName: string | null };
  }[];
}

export type KycStatus = "PENDING" | "VERIFIED" | "REJECTED";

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

// ── Témoignages d'exaucement (modération SA) ──────────────────────

export type PrayerTestimonyStatus = "PENDING" | "APPROVED" | "REJECTED";

export const adminPrayerTestimoniesKey = ["prayer", "admin-testimonies"] as const;

/** Note vocale ou vidéo d'un témoignage ; `url` temporaire, absente tant que le fichier est en préparation. */
export interface PrayerTestimonyMedia {
  id: string;
  format: "VOICE" | "VIDEO";
  status: "UPLOADED" | "PROCESSING" | "READY" | "FAILED";
  durationSec: number | null;
  url: string | null;
}

export interface AdminPrayerTestimony {
  id: string;
  /** Vide pour une note vocale ou une vidéo sans légende */
  text: string;
  format: "TEXT" | "VOICE" | "VIDEO";
  media: PrayerTestimonyMedia | null;
  anonymous: boolean;
  displayName: string;
  /** Ville facultative saisie par le fidèle, affichée sous le témoignage publié */
  city?: string | null;
  status: PrayerTestimonyStatus | null;
  rejectionReason: string | null;
  hidden: boolean;
  hiddenByAdmin: boolean;
  hiddenReason: string | null;
  hiddenAt: string | null;
  moderatedAt: string | null;
  submittedAt: string | null;
  createdAt: string;
  intercessorsCount: number;
  pendingReports: number;
}

export interface AdminPrayerTestimonyParams {
  page: number;
  limit: number;
  status?: PrayerTestimonyStatus | "";
  hidden?: string;
  sort?: string;
  order?: "asc" | "desc";
}

export const useAdminPrayerTestimonies = (params: AdminPrayerTestimonyParams) =>
  useQuery({
    queryKey: [...adminPrayerTestimoniesKey, "list", params],
    queryFn: () =>
      api.get<Paginated<AdminPrayerTestimony>>("/admin/prayer-testimonies", {
        ...params,
        status: params.status || undefined,
        hidden: params.hidden || undefined,
      }),
    placeholderData: keepPreviousData,
  });

export const moderatePrayerTestimony = (
  id: string,
  body: { status: "APPROVED" | "REJECTED"; reason?: string },
) => api.patch<AdminPrayerTestimony>(`/admin/prayer-testimonies/${id}/moderation`, body);

export const setPrayerTestimonyVisibility = (
  id: string,
  body: { hidden: boolean; reason?: string },
) => api.patch<AdminPrayerTestimony>(`/admin/prayer-testimonies/${id}/visibility`, body);

export const prayerTestimonyStatus: Record<
  PrayerTestimonyStatus,
  { label: string; color: string }
> = {
  PENDING: { label: "En attente", color: "yellow" },
  APPROVED: { label: "Approuvé", color: "green" },
  REJECTED: { label: "Refusé", color: "red" },
};

// ── Vérification d'identité (KYC) ──────────────────────

export const adminKycKey = ["admin", "intercessor-kyc"] as const;

export const kycStatusLabel: Record<KycStatus, { label: string; color: string }> = {
  PENDING: { label: "En attente", color: "yellow" },
  VERIFIED: { label: "Vérifiée", color: "green" },
  REJECTED: { label: "Refusée", color: "red" },
};

export interface AdminKyc {
  id: string;
  status: KycStatus;
  fullName: string;
  idType: string | null;
  /** Libellé français du type de pièce (ex. « Passeport ») */
  idTypeLabel?: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  intercessor: {
    id: string;
    displayName: string;
    status: IntercessorStatus;
    country: { iso2: string; name: string } | string;
  };
  user: { id: string; firstName: string | null; lastName: string | null; phone: string | null; email?: string | null };
}

export interface AdminKycDetail extends AdminKyc {
  idNumber: string;
  /** Lien signé valable 2 minutes : jamais mis en cache ni exporté */
  selfieUrl: string | null;
  note: string | null;
  reviewedBy: { id: string; firstName: string | null; lastName: string | null } | null;
}

export const useAdminKycList = (params: { page: number; limit: number; status?: string; q?: string }) =>
  useQuery({
    queryKey: [...adminKycKey, "list", params],
    queryFn: () =>
      api.get<Paginated<AdminKyc>>("/admin/intercessor-kyc", {
        ...params,
        status: params.status || undefined,
        q: params.q || undefined,
      }),
    placeholderData: keepPreviousData,
  });

/** Chaque lecture est journalisée côté serveur : aucun cache, aucune relecture automatique. */
export const useAdminKyc = (id: string | null) =>
  useQuery({
    queryKey: [...adminKycKey, "detail", id],
    queryFn: () => api.get<AdminKycDetail>(`/admin/intercessor-kyc/${id}`),
    enabled: Boolean(id),
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

export const reviewKyc = (id: string, body: { status: "VERIFIED" | "REJECTED"; note?: string }) =>
  api.patch<{ id: string; status: KycStatus; note: string | null; reviewedAt: string }>(
    `/admin/intercessor-kyc/${id}`,
    body,
  );
