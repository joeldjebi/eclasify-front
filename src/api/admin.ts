// Console Super Admin : types des réponses et requêtes partagées entre les pages.
import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import type { AgeRating, ContentAccess, ContentGenre, MediaKind, MediaStatus, Paginated, TeachingStatus, VerificationStatus } from './types';

// ── Tableau de bord ───────────────────────────

export interface PendingCounts {
  organizations: number;
  organizationsByStatus: Record<VerificationStatus, number>;
  documents: number;
  reportedComments: number;
  failedMedia: number;
  /** Lives d'églises non autorisées en attente de validation */
  pendingLives?: number;
  /** Enseignements signalés par des fidèles, pas encore masqués */
  reportedTeachings?: number;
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
    role: 'ORG_ADMIN' | 'BRANCH_ADMIN' | 'PREACHER' | 'TREASURER' | 'PRAYER_TEAM';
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
  | 'FILM_REVIEW'
  | 'NOT_PUBLISHED'
  | 'SCHEDULED'
  | 'HIDDEN_BY_ADMIN'
  | 'MEDIA_NOT_READY'
  | 'BRANCH_INACTIVE'
  | 'ORGANIZATION_NOT_VERIFIED';

/** Serviteur de Dieu derrière une chaîne (null pour une église). */
export interface TeachingServant {
  id: string;
  slug: string;
  displayName: string;
  photoUrl: string | null;
  type: { id: string; slug: string; name: string; namePlural: string; iconKey: string };
  verified: boolean;
}

export interface TeachingReport {
  id: string;
  reason: string;
  createdAt: string;
  reporter: { id: string; firstName: string | null; lastName: string | null } | null;
}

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
  /** Serviteur de Dieu si l'enseignement vient d'une chaîne de serviteur, sinon null (église) */
  servant?: TeachingServant | null;
  series: { id: string; title: string } | null;
  themes: { id: string; slug: string; name: string }[];
  mediaKind: MediaKind | null;
  mediaStatus: MediaStatus | null;
  durationSec: number | null;
  /** Film, documentaire, drama ou message */
  genre?: ContentGenre;
  ageRating?: AgeRating | null;
  access?: ContentAccess;
  /** Premier film du ministère, publié mais en attente de validation */
  awaitingFilmReview?: boolean;
  rightsAttestedAt?: string | null;
  coverUrl: string | null;
  coverWideUrl: string | null;
  isPubliclyVisible: boolean;
  notVisibleReasons: NotVisibleReason[];
  isHero: boolean;
  heroPosition: number | null;
  collectionsCount: number;
  counts: { likes: number; qualifiedListens: number; comments: number; reports?: number };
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
  /** Signalements de fidèles (les 50 plus récents) */
  reports?: TeachingReport[];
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

// ── Fiche d'un ministère ──────────────────────

export interface OrgCurrency {
  currencyCode: string;
  currencySymbol: string;
  currencyDecimals: number;
}

/** GET /admin/organizations/:id/overview — engagement hors équipe de l'église. */
export interface AdminOrgOverview {
  days: number;
  generatedAt: string;
  currency: OrgCurrency;
  teachings: {
    total: number;
    published: number;
    scheduled: number;
    pendingApproval: number;
    drafts: number;
    archived: number;
    hidden: number;
    audio: number;
    video: number;
    publishedRecent: number;
    publishedSeconds: number;
    lastPublishedAt: string | null;
  };
  engagement: {
    listens: number;
    listensRecent: number;
    listeners: number;
    likes: number;
    likesRecent: number;
    shares: number;
    sharesRecent: number;
    downloads: number;
    downloadsRecent: number;
    comments: number;
    commentsRecent: number;
    reportedComments: number;
    hiddenComments: number;
    pendingReports: number;
  };
  structure: {
    branches: number;
    activeBranches: number;
    series: number;
    members: number;
    admins: number;
    preachers: number;
    followers: number;
    followersRecent: number;
    organizationFollowers: number;
    branchFollows: number;
  };
  seeds: {
    count: number;
    amount: number;
    countRecent: number;
    amountRecent: number;
    lastAt: string | null;
    byCurrency: { currencyCode: string; count: number; amount: number }[];
  };
  series: { day: string; listens: number; likes: number; followers: number; comments: number }[];
  topTeachings: { id: string; title: string; hiddenByAdmin: boolean; listens: number }[];
  recentTeachings: {
    id: string;
    title: string;
    status: TeachingStatus;
    publishedAt: string | null;
    createdAt: string;
    hiddenByAdmin: boolean;
    preacher: { id: string; name: string };
    branch: { id: string; name: string };
  }[];
}

export type OrgRole = 'ORG_ADMIN' | 'BRANCH_ADMIN' | 'PREACHER' | 'TREASURER' | 'PRAYER_TEAM';

export interface AdminOrgBranch {
  id: string;
  name: string;
  city: string | null;
  address: string | null;
  parentId: string | null;
  parentName: string | null;
  isMain: boolean;
  isActive: boolean;
  createdAt: string;
  teachings: number;
  published: number;
  series: number;
  members: number;
  followers: number;
  listens: number;
  seedsCount: number;
  seedsAmount: number;
  managers: { id: string; name: string; role: OrgRole }[];
}

export interface AdminOrgMember {
  id: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  email: string | null;
  avatarUrl: string | null;
  status: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
  preacherTitle: string | null;
  createdAt: string;
  since: string | null;
  roles: { id: string; role: OrgRole; createdAt: string; branch: { id: string; name: string; isMain: boolean } }[];
}

export interface AdminOrgPreacher {
  id: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  title: string | null;
  phone: string | null;
  email: string | null;
  avatarUrl: string | null;
  status: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
  branches: { id: string; name: string }[];
  teachings: number;
  published: number;
  lastPublishedAt: string | null;
  listens: number;
  followers: number;
}

export interface AdminOrgSeries {
  id: string;
  type: 'SERIES' | 'PODCAST' | 'DRAMA';
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  branch: { id: string; name: string; isMain: boolean };
  coverUrl: string | null;
  episodes: number;
  published: number;
  lastPublishedAt: string | null;
  listens: number;
}

export type PaymentStatus = 'INITIATED' | 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'EXPIRED' | 'REFUNDED';

export interface AdminOrgPayment {
  id: string;
  reference: string;
  type: string;
  status: PaymentStatus;
  amount: number;
  currencyCode: string;
  message: string | null;
  paidAt: string | null;
  createdAt: string;
  payerPhone: string | null;
  payer: { id: string; name: string } | null;
  teaching: { id: string; title: string } | null;
  branch: { id: string; name: string };
  paymentMethod: { name: string; type: 'MOBILE_MONEY' | 'CARD' } | null;
  /** Payé par le fidèle (prix + frais si le fidèle les paie) */
  total?: number;
  /** Frais de service (0 pour un ancien paiement) */
  serviceFee?: number;
  feeBearer?: 'PAYER' | 'ORGANIZATION' | null;
  providerFeeEstimate?: number | null;
}

export interface AdminOrgFinances extends Paginated<AdminOrgPayment> {
  currency: OrgCurrency;
  /** Type demandé ; null : dons, achats et billets */
  type: string | null;
  summary: {
    byStatus: { status: PaymentStatus; count: number; amount: number }[];
    /** Frais de service des paiements réussis : encaissés, part FineoPay estimée, part Eclesify estimée */
    serviceFees?: { collected: number; providerEstimate: number; ecclesifyEstimate: number; providerReported: number };
    wallets: { branchId: string; branchName: string; currencyCode: string; balance: number; available: number; reserved: number }[];
    /** Soldes cumulés des portefeuilles : total (réservé compris), disponible, réservé */
    walletTotals: { total: number; available: number; reserved: number };
    /** Paiements réussis (prix et total payé) */
    seeds: { count: number; price: number; total: number };
    shop: { count: number; price: number; total: number };
    /** Frais de service des paiements réussis : payés par les fidèles / pris en charge par le ministère */
    serviceFeesSplit: { payers: number; ministry: number };
    /** 12 derniers mois : dons et achats (prix) */
    monthly: { month: string; type: 'SEED' | 'PURCHASE'; count: number; amount: number }[];
    withdrawals: {
      byStatus: { status: string; count: number; amount: number; fees: number; net: number }[];
      pendingCount: number;
      pendingAmount: number;
      paidAmount: number;
      paidNet: number;
      paidCount: number;
      /** Frais de retrait des retraits payés */
      feesPaid: number;
    };
  };
}

/** Prédication dans la liste de la console, avec partages et téléchargements. */
export type AdminTeachingRow = AdminTeaching & {
  counts: AdminTeaching['counts'] & { shares?: number; downloads?: number };
};
