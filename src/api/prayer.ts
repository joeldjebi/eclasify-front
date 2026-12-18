// Demandes de prière (boîte « Prières » de l'église), mur de prière et statistiques Super Admin.

import { useQuery } from '@tanstack/react-query';
import { api } from './client';

export type PrayerStatus = 'RECEIVED' | 'PRAYED' | 'ANSWERED' | 'CLOSED';
export type PrayerVisibility = 'PASTOR_ONLY' | 'PRAYER_TEAM';
export type WallStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export const PRAYER_STATUSES: PrayerStatus[] = ['RECEIVED', 'PRAYED', 'ANSWERED', 'CLOSED'];

export const PRAYER_KEY = 'prayer';

export interface PrayerListItem {
  id: string;
  status: PrayerStatus;
  visibility: PrayerVisibility;
  need: { slug: string; label: string } | null;
  isNew: boolean;
  displayName: string;
  contactMe: boolean;
  contactChannel: 'CALL' | 'WHATSAPP' | null;
  prayedCount: number;
  lastPrayedAt: string | null;
  reported: boolean;
  assignedTo: { id: string; name: string } | null;
  wallPost: { id: string; status: WallStatus } | null;
  createdAt: string;
  preview: string;
}

export interface PrayerDetail extends Omit<PrayerListItem, 'preview'> {
  text: string;
  phone: string | null;
  note: string | null;
}

export interface PrayerListPage {
  items: PrayerListItem[];
  nextCursor: string | null;
  counts: Record<PrayerStatus, number>;
  newCount: number;
}

export interface PrayerSummary {
  new: number;
  weekReceived: number;
  weekPrayed: number;
}

export interface PrayerTeamMember {
  id: string;
  name: string;
  roles: string[];
}

export interface WallPostItem {
  id: string;
  text: string;
  displayName: string;
  organization: { id: string; name: string; slug: string };
  prayCount: number;
  createdAt: string;
  status: WallStatus;
  rejectionReason: string | null;
  hidden: boolean;
}

export interface OrgWallPage {
  items: WallPostItem[];
  nextCursor: string | null;
  counts: Record<WallStatus, number>;
}

/** Compteur du menu et du tableau de bord (nouvelles demandes, cette semaine, portées en prière). */
export const usePrayerSummary = (orgId: string, enabled = true) =>
  useQuery({
    queryKey: [PRAYER_KEY, 'summary', orgId],
    queryFn: () => api.get<PrayerSummary>(`/organizations/${orgId}/prayer-requests/summary`),
    enabled: enabled && Boolean(orgId),
    refetchInterval: 60_000,
  });

export const usePendingWall = (orgId: string, enabled = true) =>
  useQuery({
    queryKey: [PRAYER_KEY, 'wall-pending', orgId],
    queryFn: () => api.get<{ pending: number }>(`/organizations/${orgId}/prayer-wall/pending-count`),
    enabled: enabled && Boolean(orgId),
    refetchInterval: 60_000,
  });

/** Console Super Admin : file de modération du mur (texte public uniquement). */
export interface AdminWallPost {
  id: string;
  text: string;
  displayName: string;
  /** null : publication confiée aux intercesseurs (sans église) */
  organization: { id: string; name: string; slug: string } | null;
  intercessorsCount?: number;
  status: WallStatus;
  prayCount: number;
  createdAt: string;
  hidden: { isHidden: boolean; byAdmin: boolean; reason: string | null; at: string | null };
  reports: { count: number; notes: string[] };
}

/** Publication du mur envoyée aux intercesseurs, à valider par le Super Admin. */
export interface AdminPendingWallPost {
  id: string;
  text: string;
  anonymous: boolean;
  displayName: string;
  createdAt: string;
  intercessorsCount: number;
  countryName: string | null;
}

export interface AdminPendingWallPage {
  items: AdminPendingWallPost[];
  nextCursor: string | null;
  total: number;
}

export interface AdminWallPage {
  items: AdminWallPost[];
  total: number;
  page: number;
  limit: number;
  counts: { hidden: number };
}

export interface AdminPrayerStats {
  requests: {
    total: number;
    byStatus: Record<PrayerStatus, number>;
    last7Days: number;
    last30Days: number;
    prayedTimes: number;
    reportedAsAbusive: number;
    contactRequested: number;
    churchesConcerned: number;
    sentToIntercessors: number;
    activePenalties: number;
  };
  wall: { byStatus: Record<WallStatus, number>; hidden: number; prayers: number };
  /** Publications du mur confiées aux intercesseurs, en attente du Super Admin */
  wallPendingIntercessors?: number;
  intercessors: {
    byStatus: Record<'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED', number>;
    total: number;
    activeCommitments: number;
    checkIns: number;
    reports: number;
  };
  prayerTestimonies: {
    byStatus: Record<'PENDING' | 'APPROVED' | 'REJECTED', number>;
    total: number;
    privateOnly: number;
    hidden: number;
    reports: number;
  };
}
