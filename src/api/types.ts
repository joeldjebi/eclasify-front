// Types des réponses de l'API Eclesify (montants et décimaux en chaînes).

export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';
export type FinancialMode = 'CENTRALIZED' | 'DECENTRALIZED' | 'SHARED';
export type BranchRole = 'ORG_ADMIN' | 'BRANCH_ADMIN' | 'PREACHER' | 'TREASURER' | 'PRAYER_TEAM';
export type TeachingStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'ARCHIVED';
export type MediaStatus = 'UPLOADED' | 'PROCESSING' | 'READY' | 'FAILED';
export type MediaKind = 'AUDIO' | 'VIDEO' | 'IMAGE' | 'DOCUMENT';
export type SeriesType = 'SERIES' | 'PODCAST' | 'DRAMA';
/** Genre d'un contenu : message ordinaire, ou film / documentaire / épisode de drama (ministères) */
export type ContentGenre = 'MESSAGE' | 'FILM' | 'DOCUMENTARY' | 'DRAMA';
/** Âge conseillé d'un film, d'un documentaire ou d'un drama */
export type AgeRating = 'ALL' | 'AGE_12' | 'AGE_16';
/** Accès au contenu (V1 : gratuit seulement ; payant, abonnement… viendront plus tard) */
export type ContentAccess = 'FREE';
export type PaymentMethodType = 'MOBILE_MONEY' | 'CARD';

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface Me {
  id: string;
  /** Numéro de connexion (app mobile), vérifié par SMS */
  phone: string | null;
  /** Numéro de contact facultatif, non vérifié : ne sert jamais à se connecter */
  contactPhone?: string | null;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  /** Titre public de prédicateur, ex : « Pasteur principal » */
  preacherTitle: string | null;
  /** Présentation publique (page Pasteur de l'app) */
  bio: string | null;
  /** Lien temporaire (signé) vers la photo de profil : ne pas le stocker */
  avatarUrl: string | null;
  isSuperAdmin: boolean;
  hasPassword: boolean;
  /** Adresse e-mail confirmée par le lien reçu */
  emailVerified?: boolean;
  /** Inscription non terminée : le back-office reste fermé tant que l'adresse n'est pas vérifiée */
  emailVerificationRequired?: boolean;
  /** Suppression du compte programmée à cette date (ISO), sinon null ; se reconnecter l'annule */
  deletionScheduledAt?: string | null;
  country: { iso2: string; name: string; currencyCode: string } | null;
  /** Langue de l'interface choisie (fr | en), null si jamais choisie */
  locale?: string | null;
}

export interface PublicCountry {
  iso2: string;
  name: string;
  phoneCode: string;
  phoneLength: number;
  flag: string | null;
}

export interface PaymentMethod {
  id: string;
  code: string;
  name: string;
  type: PaymentMethodType;
  fineopayCode: string | null;
  feeRate: string | null;
  isActive: boolean;
}

/** Langue d'un message ou d'une série (le contenu n'est jamais traduit). */
export type ContentLanguage = 'fr' | 'en';

export interface Country {
  id: string;
  iso2: string;
  iso3: string;
  name: string;
  /** Nom anglais (app en anglais) ; null : le nom français est utilisé */
  nameEn: string | null;
  phoneCode: string;
  phoneLength: number;
  currencyCode: string;
  currencySymbol: string;
  currencyDecimals: number;
  timezone: string;
  defaultLocale: string;
  flag: string | null;
  suggestedAmounts: string[];
  minAmount: string;
  maxAmount: string;
  /** Obsolète (ancienne commission, historique) */
  commissionRate: string | null;
  /** Frais de service par type de paiement, en % du prix */
  seedServiceFeeRate: string;
  shopServiceFeeRate: string;
  ticketServiceFeeRate: string;
  /** Taux « carte » (agrégateur FINEOPAY_PSP seulement) ; les taux ci-dessus sont ceux du Mobile Money */
  cardSeedServiceFeeRate?: string;
  cardShopServiceFeeRate?: string;
  cardTicketServiceFeeRate?: string;
  /** Frais de service des offrandes aux intercesseurs (%) : Mobile Money puis carte */
  offeringServiceFeeRate?: string;
  cardOfferingServiceFeeRate?: string;
  /** Agrégateur de paiement actif dans le pays (nouveaux paiements) */
  paymentProvider?: 'FINEOPAY_LINK' | 'FINEOPAY_PSP';
  /** Qui paie les frais FineoPay : PAYER (le fidèle, aucun frais de service Eclesify) ou PLATFORM (Eclesify) */
  providerFeesPaidBy?: 'PAYER' | 'PLATFORM';
  /** Frais de retrait en % du montant retiré */
  withdrawalFeeRate: string;
  /** Taux FineoPay estimé en % (suivi seulement) ; null : inconnu */
  providerFeeRate: string | null;
  /** Montant minimum d'un retrait (null : aucun minimum) */
  minWithdrawalAmount?: string | null;
  /** Numéros d'aide affichés en cas de détresse (aucun par défaut) */
  helpLines?: { label: string; labelEn?: string; phone: string }[] | null;
  /** Intercesseurs max. par sujet de prière (1-100, défaut 10) */
  intercessorsPerRequestMax?: number;
  /** Sujets en cours max. par intercesseur (1-100, défaut 15) */
  requestsPerIntercessorMax?: number;
  /** Serviteurs de Dieu : durée max. d'un audio, en minutes (1-240, défaut 90) */
  servantAudioMaxMinutes?: number;
  /** Serviteurs de Dieu : durée max. d'une vidéo, en minutes (1-120, défaut 30) */
  servantVideoMaxMinutes?: number;
  /** Jours de blocage après suppression d'un sujet porté (0-90, défaut 7 ; 0 : aucun) */
  prayerDeleteCooldownDays?: number;
  /** Témoignages d'exaucement publics publiés automatiquement s'ils passent les filtres (défaut true) */
  testimonyAutoPublish?: boolean;
  /** Publications du mur sans église publiées automatiquement (défaut true) */
  wallAutoPublish?: boolean;
  isActive: boolean;
  paymentMethods: PaymentMethod[];
}

export interface MyOrganization {
  id: string;
  name: string;
  slug: string;
  acronym: string | null;
  logoUrl: string | null;
  verificationStatus: VerificationStatus;
  country: { iso2: string; name: string };
  roles: { role: BranchRole; branchId: string; branchName: string }[];
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  acronym: string | null;
  /** Lien temporaire (signé) vers le logo : ne pas le stocker */
  logoUrl: string | null;
  logoMediaId: string | null;
  verificationStatus: VerificationStatus;
  verificationNote: string | null;
  verifiedAt: string | null;
  financialMode: FinancialMode;
  requireContentApproval: boolean;
  /** Publier automatiquement les sous-titres générés (défaut : oui) */
  subtitlesAutoPublish?: boolean;
  createdAt: string;
  country: { iso2: string; name: string; currencyCode: string; timezone: string };
  _count: { branches: number };
  mainBranchId: string;
  isOrgAdmin: boolean;
  /** Ministère (CHURCH) ou chaîne de serviteur */
  kind?: 'CHURCH' | 'SERVANT_CHANNEL';
  /** Premier film validé par le Super Admin (null : le prochain film sera vérifié avant d'apparaître) */
  filmsApprovedAt?: string | null;
  /** Chaînes de diffusion des lives (paramètres du ministère) */
  youtubeChannelUrl?: string | null;
  facebookPageUrl?: string | null;
  tiktokUsername?: string | null;
}

export interface Branch {
  id: string;
  organizationId: string;
  parentId: string | null;
  name: string;
  city: string | null;
  address: string | null;
  isActive: boolean;
  createdAt: string;
  _count: { children: number; roles: number };
  myRoles?: BranchRole[];
}

export interface Member {
  id: string;
  role: BranchRole;
  createdAt: string;
  user: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    phone: string | null;
    email: string | null;
    avatarUrl: string | null;
  };
}

export interface Media {
  id: string;
  kind: MediaKind;
  status: MediaStatus;
  originalName: string | null;
  mimeType: string;
  sizeBytes: number;
  durationSec: number | null;
  error: string | null;
  createdAt: string;
  /** Lien temporaire vers le fichier d'origine (GET /media/:id) : aperçu de l'image, écoute de l'audio ou de la vidéo */
  previewUrl?: string | null;
}

/** Origine de la pochette affichée dans l'app (null : couverture générée, couleur + titre). */
export type CoverSource = 'teaching' | 'series' | 'video' | 'logo';

/**
 * Pochette résolue par l'API : carrée (audio, séries, écran verrouillé) et 16:9 (vidéo).
 * coverWideUrl est null quand seule une image carrée existe (logo). Liens temporaires.
 */
export interface ResolvedCover {
  coverUrl: string | null;
  coverWideUrl: string | null;
  coverSource: CoverSource | null;
}

export interface Series extends Partial<ResolvedCover> {
  id: string;
  branchId: string;
  type: SeriesType;
  title: string;
  description: string | null;
  /** Langue de la série, proposée par défaut à ses épisodes */
  language?: ContentLanguage;
  coverId: string | null;
  /** Drama : âge conseillé, affiche verticale, accès */
  ageRating?: AgeRating | null;
  posterId?: string | null;
  posterUrl?: string | null;
  access?: ContentAccess;
  /** Préparée par l'envoi groupé et pas encore envoyée : invisible dans l'app */
  isDraft?: boolean;
  createdAt: string;
  _count?: { teachings: number };
  /** Numéro proposé pour le prochain épisode (liste des séries d'une branche) */
  nextEpisodeNumber?: number;
  /** Dernier épisode (numéro le plus élevé, hors archives) : repère et valeurs par défaut du suivant */
  lastEpisode?: {
    id: string;
    title: string;
    episodeNumber: number | null;
    status: TeachingStatus;
    publishedAt: string | null;
    createdAt: string;
    preacherId: string;
    themeIds: string[];
  } | null;
}

/** Message seul en cours de préparation (GET /organizations/:orgId/teaching-drafts). */
export interface TeachingDraftSummary {
  id: string;
  title: string;
  updatedAt: string;
  reviewNote: string | null;
  episodeNumber: number | null;
  branch: { id: string; name: string };
  series: { id: string; title: string; type: SeriesType } | null;
  media: { kind: MediaKind; status: MediaStatus; durationSec: number | null } | null;
}

/** Choix de publication de l'envoi groupé (repris à la reprise du brouillon). */
export interface SeriesDraftPlan {
  mode: 'NOW' | 'SCHEDULE' | 'DRAFT';
  rhythm?: 'DAILY' | 'WEEKLY' | 'SAME_DAY';
  startDate?: string;
  time?: string;
}

export interface SeriesDraftDefaults {
  format?: 'AUDIO' | 'VIDEO';
  preacherId?: string;
  themeIds?: string[];
}

/** Envoi groupé en cours (GET /organizations/:orgId/series-drafts). */
export interface SeriesDraftSummary {
  id: string;
  seriesId: string;
  seriesTitle: string;
  seriesType: SeriesType;
  seriesIsDraft: boolean;
  branch: { id: string; name: string };
  createdSeries: boolean;
  episodeCount: number;
  updatedAt: string;
}

export interface SeriesDraftEpisode {
  id: string;
  key?: string | null;
  title: string;
  description: string | null;
  episodeNumber: number | null;
  preacherId: string;
  mediaId: string | null;
  scheduledAt: string | null;
  themeIds: string[];
  language?: ContentLanguage;
  media: {
    id: string;
    kind: MediaKind;
    status: MediaStatus;
    originalName: string | null;
    sizeBytes: number;
    durationSec: number | null;
    error: string | null;
    previewUrl: string;
  } | null;
}

/** Brouillon d'envoi groupé enregistré sur le serveur (GET/PUT /series/:id/draft). */
export interface SeriesDraft {
  id: string;
  createdSeries: boolean;
  plan: SeriesDraftPlan | null;
  defaults: SeriesDraftDefaults | null;
  updatedAt: string;
  series: {
    id: string;
    title: string;
    description: string | null;
    type: SeriesType;
    language?: ContentLanguage;
    coverId: string | null;
    isDraft: boolean;
    branchId: string;
    branchName: string;
  };
  episodes: SeriesDraftEpisode[];
}

/** Résultat de l'envoi final (POST /series/:id/draft/publish). */
export interface SeriesDraftPublishResult {
  seriesId: string;
  seriesTitle: string;
  seriesType: SeriesType;
  status: 'PUBLISHED' | 'PENDING_APPROVAL';
  count: number;
  scheduledCount: number;
  episodes: {
    id: string;
    title: string;
    episodeNumber: number | null;
    status: TeachingStatus;
    scheduledAt: string | null;
    publishedAt: string | null;
    media: { id: string; kind: MediaKind; status: MediaStatus; durationSec: number | null } | null;
  }[];
}

export interface Teaching extends Partial<ResolvedCover> {
  id: string;
  branchId: string;
  preacherId: string;
  seriesId: string | null;
  episodeNumber: number | null;
  title: string;
  description: string | null;
  /** Langue dans laquelle le message a été prêché */
  language?: ContentLanguage;
  /** Jour où le message a été prêché (ISO, minuit UTC) */
  preachedOn?: string | null;
  bibleReferences: string[];
  mediaId: string | null;
  /** Vidéo YouTube lue avec le lecteur intégré, à la place d'un fichier */
  youtubeVideoId?: string | null;
  coverId: string | null;
  /** Film, documentaire, épisode de drama ou message ordinaire */
  genre?: ContentGenre;
  ageRating?: AgeRating | null;
  /** Affiche verticale (2:3) d'un film */
  posterId?: string | null;
  posterUrl?: string | null;
  poster?: { id: string; status: MediaStatus } | null;
  access?: ContentAccess;
  /** Attestation des droits de diffusion (film, documentaire, drama) */
  rightsAttestedAt?: string | null;
  /** Premier film du ministère : publié mais en attente de la validation du Super Admin */
  awaitingFilmReview?: boolean;
  status: TeachingStatus;
  scheduledAt: string | null;
  publishedAt: string | null;
  reviewNote: string | null;
  /** Les fidèles peuvent commenter dans l'app */
  commentsEnabled: boolean;
  /** Commentaires visibles (principaux et réponses), présent sur le détail */
  commentCount?: number;
  createdAt: string;
  updatedAt: string;
  preacher: { id: string; firstName: string | null; lastName: string | null; preacherTitle?: string | null };
  themes: ThemeSummary[];
  series: { id: string; title: string; type: SeriesType } | null;
  media: { id: string; kind: MediaKind; status: MediaStatus; durationSec: number | null; error: string | null } | null;
  cover: { id: string; status: MediaStatus } | null;
  branch: { id: string; name: string; organizationId: string };
  myRoles?: BranchRole[];
  stats?: TeachingStats;
}

/** Statistiques d'un enseignement (engagement hors équipe de l'église). */
export interface TeachingStats {
  listens: number;
  secondsListened: number;
  qualifiedListens: number;
  uniqueListeners: number;
  likes: number;
  shares: number;
  openedShares: number;
  /** Commentaires des fidèles (hors équipe, hors supprimés) */
  comments?: number;
  completionRate: number | null;
}

export interface ThemeSummary {
  id: string;
  slug: string;
  name: string;
  iconKey: string;
}

/** Thème actif (GET /catalog/themes). */
export interface PublicTheme extends ThemeSummary {
  teachingCount: number;
}

/** Thème vu par le Super Admin (GET /admin/themes). */
export interface AdminTheme extends ThemeSummary {
  /** Nom anglais (app en anglais) ; null : le nom français est utilisé */
  nameEn: string | null;
  sortOrder: number;
  isActive: boolean;
  teachingCount: number;
}

export interface AdminOrganization {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  acronym: string | null;
  logoUrl: string | null;
  verificationStatus: VerificationStatus;
  verificationNote: string | null;
  verifiedAt: string | null;
  createdAt: string;
  country: { iso2: string; name: string };
  _count?: { branches: number };
}

export interface AdminOrganizationDetail extends AdminOrganization {
  updatedAt: string;
  financialMode: FinancialMode;
  parentSharePercent: string | null;
  requireContentApproval: boolean;
  createdBy: PersonSummary | null;
  branches: { id: string; name: string; city: string | null; address?: string | null; parentId: string | null; isActive: boolean }[];
  admins: PersonSummary[];
  documents: unknown[];
}

export interface PersonSummary {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
}

export interface Dashboard {
  days: number;
  teachings: { draft: number; pendingApproval: number; published: number; archived: number };
  listens: { total: number; secondsListened: number; perDay: { day: string; listens: number }[] };
  topTeachings: { id: string; title: string; listens: number }[];
  /** Engagement sur la période, hors équipe de l'église */
  engagement: {
    qualifiedListens: number;
    uniqueListeners: number;
    likes: number;
    shares: number;
    openedShares: number;
    /** Commentaires des fidèles (hors équipe, hors supprimés) */
    comments?: number;
    startedPlays: number;
    completedPlays: number;
    completionRate: number | null;
  };
  topTeachings7d: RankedTeaching[];
  topTeachings30d: RankedTeaching[];
  recentTeachings: {
    id: string;
    title: string;
    status: TeachingStatus;
    updatedAt: string;
    preacher: { firstName: string | null; lastName: string | null };
    branch: { name: string };
  }[];
  activeBranches: number;
  teamMembers: number;
}

/** Enseignement classé (score « tendances » = auditeurs + 3 × J'aime + 5 × partages ouverts). */
export interface RankedTeaching {
  id: string;
  title: string;
  score: number;
  listeners: number;
  likes: number;
  openedShares: number;
}

// ── Commentaires (modération) ─────────────────

export type CommentStatus = 'VISIBLE' | 'HIDDEN' | 'DELETED';
export type CommentReportReason = 'SPAM' | 'ABUSE' | 'HATE' | 'OFF_TOPIC' | 'OTHER';
/** Onglets de modération : REPORTED = signalements en attente */
export type CommentModerationFilter = 'REPORTED' | 'VISIBLE' | 'HIDDEN';
export type CommentModerationAction = 'hide' | 'unhide' | 'pin' | 'unpin' | 'dismiss';

export interface ModeratedComment {
  id: string;
  parentId: string | null;
  body: string;
  status: CommentStatus;
  hiddenReason: string | null;
  likeCount: number;
  replyCount: number;
  isPinned: boolean;
  createdAt: string;
  editedAt: string | null;
  updatedAt: string;
  author: { id: string; name: string; avatarUrl: string | null };
  teaching: { id: string; title: string };
  branch: { id: string; name: string };
  organization: { id: string; name: string };
  reports: {
    count: number;
    reasons: Record<CommentReportReason, number>;
    notes: string[];
    lastReportedAt: string | null;
  };
}

export interface CommentModerationPage extends Paginated<ModeratedComment> {
  counts: Record<CommentModerationFilter, number>;
}

// ── Listes du back-office ─────────────────────

/** Onglets de la liste des enseignements (SCHEDULED = publié à une date future). */
export type TeachingTab = 'ALL' | 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'SCHEDULED' | 'ARCHIVED';

export interface TeachingListPage extends Paginated<Teaching> {
  counts?: Record<TeachingTab, number>;
}

/** Fichier de la médiathèque (GET /organizations/:orgId/media). */
export interface LibraryMedia {
  id: string;
  kind: MediaKind;
  status: MediaStatus;
  originalName: string | null;
  mimeType: string;
  sizeBytes: number;
  durationSec: number | null;
  error: string | null;
  /** Préparation du streaming adaptatif (HLS) ; le fichier reste lisible et publiable en MP4 pendant ce temps */
  hlsStatus?: 'PENDING' | 'PROCESSING' | 'READY' | 'FAILED' | null;
  createdAt: string;
  updatedAt: string;
  uploadedBy: { id: string; firstName: string | null; lastName: string | null } | null;
  usage: {
    teachings: { id: string; title: string; status: TeachingStatus }[];
    series: { id: string; title: string }[];
    isLogo: boolean;
  };
  inUse: boolean;
}

export interface MediaLibraryPage extends Paginated<LibraryMedia> {
  counts: { ALL: number; PROCESSING: number; READY: number; FAILED: number };
  totalBytes: number;
}

/** Ligne de la page Audience (GET /organizations/:orgId/audience). */
export interface AudienceRow {
  id: string;
  title: string;
  status: TeachingStatus;
  publishedAt: string | null;
  episodeNumber: number | null;
  branch: { id: string; name: string };
  preacher: { id: string; firstName: string | null; lastName: string | null };
  series: { id: string; title: string; type: SeriesType } | null;
  media: { kind: MediaKind; durationSec: number | null } | null;
  stats: {
    listens: number;
    secondsListened: number;
    qualifiedListens: number;
    uniqueListeners: number;
    likes: number;
    shares: number;
    openedShares: number;
    comments: number;
    startedPlays: number;
    completedPlays: number;
    completionRate: number | null;
  };
}

export interface AudiencePage extends Paginated<AudienceRow> {
  days: number;
  totals: Dashboard['engagement'];
}

/** Entrée du journal d'activité (GET /organizations/:orgId/audit-logs). */
export interface ActivityEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  entityLabel: string | null;
  data: Record<string, unknown> | null;
  createdAt: string;
  actor: { id: string; firstName: string | null; lastName: string | null } | null;
}

/** Membre de l'équipe et sa présentation publique (GET /organizations/:orgId/preachers). */
export interface OrgPreacher {
  id: string;
  firstName: string | null;
  lastName: string | null;
  name: string;
  title: string | null;
  avatarUrl: string | null;
  bio: string | null;
  roles: { role: BranchRole; branch: { id: string; name: string } }[];
}

// ── Lives (YouTube, Facebook, TikTok relayés sur Eclesify) ──

export type LivePlatform = 'YOUTUBE' | 'FACEBOOK' | 'TIKTOK';
export type LiveStatus = 'SCHEDULED' | 'LIVE' | 'ENDED';
export type LiveReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

/** Live vu par l'équipe de l'église ou le Super Admin. */
export interface LiveManaged {
  id: string;
  organizationId: string;
  /** null : live de tout le ministère */
  branchId: string | null;
  platform: LivePlatform;
  url: string;
  /** Lecteur intégrable (YouTube, Facebook) ; null pour TikTok */
  embedUrl: string | null;
  title: string;
  description: string | null;
  status: LiveStatus;
  scheduledAt: string | null;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
  hiddenByAdmin: boolean;
  adminHiddenReason: string | null;
  adminHiddenAt: string | null;
  /** Validation Eclesify (églises non autorisées) : invisible des fidèles tant que ce n'est pas APPROVED */
  reviewStatus?: LiveReviewStatus;
  /** Motif du refus, communiqué à l'église */
  reviewReason?: string | null;
  reviewedAt?: string | null;
  org: { id: string; name: string; sigle?: string | null; acronym: string | null; slug: string; logoUrl: string | null };
  branch: { id: string; name: string } | null;
}

/** Résultat de POST /live-streams/detect. */
export interface LiveDetection {
  platform: LivePlatform;
  url: string;
  videoId: string | null;
  embedUrl: string | null;
}

/** Besoin « Pour ce que vous vivez » vu par le Super Admin (GET /admin/needs). */
export interface AdminNeed {
  id: string;
  slug: string;
  /** Phrase complète, ex : « Je traverse un deuil » */
  label: string;
  /** null : à traduire (le français est montré en anglais) */
  labelEn: string | null;
  /** Libellé court de la pastille, ex : « Deuil » */
  shortLabel: string;
  shortLabelEn: string | null;
  iconKey: string;
  themeId: string;
  sortOrder: number;
  isActive: boolean;
  theme: { id: string; slug: string; name: string; isActive: boolean };
  /** Messages visibles du thème lié : à 0, la pastille n'apparaît pas chez les fidèles */
  teachingCount: number;
}

/** Corps de POST /admin/needs et PATCH /admin/needs/:id. */
export interface AdminNeedInput {
  slug?: string;
  label: string;
  labelEn: string | null;
  shortLabel: string;
  shortLabelEn: string | null;
  iconKey: string;
  themeId: string;
  isActive: boolean;
}
