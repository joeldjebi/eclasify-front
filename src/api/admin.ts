// Console Super Admin : types des réponses et requêtes partagées entre les pages.
import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import type { MediaKind, MediaStatus, Paginated, TeachingStatus, VerificationStatus } from './types';

// ── Tableau de bord ───────────────────────────

export interface PendingCounts {
  organizations: number;
  organizationsByStatus: Record<VerificationStatus, number>;
  documents: number;
  reportedComments: number;
  failedMedia: number;
}

export interface OrgMini {
  id: string;
  name: string;
  acronym: string | null;
}

export interface AdminStats {
  days: number;
  from: string;
  to: string;
  generatedAt: string;
  totals: {
    users: number;
    believers: number;
    preachers: number;
    staff: number;
    superAdmins: number;
    suspendedUsers: number;
    organizations: Record<VerificationStatus | 'total', number>;
    branches: number;
    teachings: { audio: number; video: number; total: number; hidden: number };
    series: number;
    listeningHours: number;
    qualifiedListens: number;
    likes: number;
    openedShares: number;
    comments: number;
  };
  period: {
    newUsers: number;
    newOrganizations: number;
    newTeachings: number;
    qualifiedListens: number;
    likes: number;
    openedShares: number;
    comments: number;
  };
  series: { day: string; newUsers: number; qualifiedListens: number; newTeachings: number }[];
  topOrganizations: (OrgMini & {
    logoUrl: string | null;
    verificationStatus: VerificationStatus;
    country: { iso2: string; name: string };
    listens: number;
    likes: number;
  })[];
  topTeachings: {
    id: string;
    title: string;
    hiddenByAdmin: boolean;
    mediaKind: MediaKind;
    preacher: { id: string; firstName: string | null; lastName: string | null };
    organization: OrgMini;
    listens: number;
    likes: number;
  }[];
  byCountry: { iso2: string; name: string; flag: string | null; users: number; organizations: number; listens: number }[];
  byCity: { city: string; branches: number; listens: number }[];
  pending: PendingCounts;
}

/** Éléments à traiter (pastilles du menu), actualisés toutes les 2 minutes. */
export const usePendingCounts = () =>
  useQuery({
    queryKey: ['admin', 'pending'],
    queryFn: () => api.get<PendingCounts>('/admin/stats/pending'),
    refetchInterval: 2 * 60_000,
    staleTime: 30_000,
  });

// ── Utilisateurs ──────────────────────────────

export type AdminUserRole = 'BELIEVER' | 'PREACHER' | 'ORG_STAFF' | 'SUPER_ADMIN';
export type AdminAccountStatus = 'ACTIVE' | 'SUSPENDED' | 'DELETION_SCHEDULED' | 'DELETED';

export interface AdminUser {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  isSuperAdmin: boolean;
  status: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
  accountStatus: AdminAccountStatus;
  deletionScheduledAt: string | null;
  createdAt: string;
  country: { iso2: string; name: string; flag: string | null } | null;
  roles: AdminUserRole[];
  organizations: OrgMini[];
  teachingsCount: number;
}

export interface AdminUserDetail extends AdminUser {
  preacherTitle: string | null;
  bio: string | null;
  updatedAt: string;
  deletedAt: string | null;
  hasPassword: boolean;
  branchRoles: {
    id: string;
    role: 'ORG_ADMIN' | 'BRANCH_ADMIN' | 'PREACHER' | 'TREASURER';
    createdAt: string;
    branch: { id: string; name: string; city: string | null; isMain: boolean };
    organization: OrgMini & { verificationStatus: VerificationStatus };
  }[];
  counts: {
    teachings: number;
    qualifiedListens: number;
    listenedTeachings: number;
    likes: number;
    comments: number;
    follows: number;
    followers: number;
    shares: number;
    activeSessions: number;
  };
  lastActivityAt: string | null;
  suspension: { at: string; reason: string | null; by: { id: string; firstName: string | null; lastName: string | null } | null } | null;
}

// ── Prédications ──────────────────────────────

export type NotVisibleReason =
  | 'NOT_PUBLISHED'
  | 'SCHEDULED'
  | 'HIDDEN_BY_ADMIN'
  | 'MEDIA_NOT_READY'
  | 'BRANCH_INACTIVE'
  | 'ORGANIZATION_NOT_VERIFIED';

export interface AdminTeaching {
  id: string;
  title: string;
  status: TeachingStatus;
  publishedAt: string | null;
  scheduledAt: string | null;
  createdAt: string;
  hiddenByAdmin: boolean;
  adminHiddenReason: string | null;
  adminHiddenAt: string | null;
  preacher: { id: string; name: string; title: string | null; avatarUrl: string | null; firstName: string | null; lastName: string | null };
  branch: { id: string; name: string; city: string | null; isActive: boolean };
  organization: OrgMini & { slug: string; logoUrl: string | null; verificationStatus: VerificationStatus };
  series: { id: string; title: string } | null;
  themes: { id: string; slug: string; name: string }[];
  mediaKind: MediaKind | null;
  mediaStatus: MediaStatus | null;
  durationSec: number | null;
  coverUrl: string | null;
  coverWideUrl: string | null;
  isPubliclyVisible: boolean;
  notVisibleReasons: NotVisibleReason[];
  isHero: boolean;
  heroPosition: number | null;
  collectionsCount: number;
  counts: { likes: number; qualifiedListens: number; comments: number };
}

export interface AdminTeachingDetail extends AdminTeaching {
  description: string | null;
  bibleReferences: string[];
  reviewNote: string | null;
  commentsEnabled: boolean;
  createdBy: { id: string; firstName: string | null; lastName: string | null };
  mediaError: string | null;
  streamUrl: string | null;
  videoUrl: string | null;
  collections: { id: string; title: string }[];
  counts: AdminTeaching['counts'] & {
    uniqueListeners: number;
    openedShares: number;
    startedPlaybacks: number;
    completedPlaybacks: number;
  };
}

// ── Mise en avant ─────────────────────────────

export interface FeaturedCollection {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  position: number;
  isActive: boolean;
  activeFrom: string | null;
  activeTo: string | null;
  coverUrl: string | null;
  coverWideUrl: string | null;
  isLive: boolean;
  items: AdminTeaching[];
}

export interface FeaturedAdmin {
  heroes: AdminTeaching[];
  collections: FeaturedCollection[];
}

// ── Journal d'activité ────────────────────────

export interface AdminAuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  entityLabel: string | null;
  organization: OrgMini | null;
  data: Record<string, unknown> | null;
  createdAt: string;
  actor: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    isSuperAdmin: boolean;
    avatarUrl: string | null;
  } | null;
}

export type AdminAuditPage = Paginated<AdminAuditEntry>;

// ── Justificatifs de vérification ─────────────

export type DocumentType = 'STATUTS' | 'RECEPISSE' | 'PIECE_IDENTITE_RESPONSABLE' | 'AUTRE';
export type DocumentStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

export interface OrganizationDocument {
  id: string;
  organizationId: string;
  type: DocumentType;
  status: DocumentStatus;
  note: string | null;
  reviewedAt: string | null;
  createdAt: string;
  fileName: string | null;
  mimeType: string;
  sizeBytes: number;
  /** Lien temporaire (15 min) */
  url: string;
}

export interface OrganizationDocuments {
  verificationStatus: VerificationStatus;
  verificationNote: string | null;
  checklist: { type: DocumentType; status: DocumentStatus | 'MISSING' }[];
  complete: boolean;
  documents: OrganizationDocument[];
}

export const organizationDocumentsKey = (orgId: string) => ['admin', 'organizations', orgId, 'documents'];

/** Pièces justificatives d'un ministère (Super Admin). */
export const useOrganizationDocuments = (orgId: string) =>
  useQuery({
    queryKey: organizationDocumentsKey(orgId),
    queryFn: () => api.get<OrganizationDocuments>(`/admin/organizations/${orgId}/documents`),
  });
