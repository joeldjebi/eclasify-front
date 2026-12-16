// Console Super Admin : e-mails d'information aux administrateurs des ministères.
import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import type { Paginated, VerificationStatus } from './types';

export type AudienceMode = 'all' | 'filter' | 'selection';

export interface Audience {
  mode: AudienceMode;
  countries?: string[];
  verificationStatuses?: VerificationStatus[];
  activity?: 'active' | 'inactive';
  organizationIds?: string[];
}

export interface AudienceSummary {
  organizations: number;
  count: number;
  /** Pause entre deux e-mails d'une campagne (MAIL_CAMPAIGN_INTERVAL_MS) */
  intervalMs: number;
  sample: { name: string | null; email: string; organizations: string[] }[];
}

export type CampaignStatus = 'QUEUED' | 'SENDING' | 'DONE';
export type RecipientStatus = 'PENDING' | 'SENDING' | 'SENT' | 'FAILED';

export interface Campaign {
  id: string;
  subject: string;
  body?: string;
  replyTo: string | null;
  filters: Audience;
  status: CampaignStatus;
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  pendingCount: number;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  createdBy?: { id: string; firstName: string | null; lastName: string | null; email: string | null } | null;
}

export interface CampaignRecipient {
  id: string;
  email: string;
  name: string | null;
  organizations: string[];
  status: RecipientStatus;
  attempts: number;
  error: string | null;
  sentAt: string | null;
}

export interface CampaignDetail {
  campaign: Campaign;
  recipients: Paginated<CampaignRecipient>;
}

export interface MailPreview {
  subject: string;
  html: string;
  text: string;
}

export const campaignsKey = ['admin', 'communications'] as const;

/** Historique : se rafraîchit tant qu'une campagne est en cours d'envoi. */
export const useCampaigns = (page: number) =>
  useQuery({
    queryKey: [...campaignsKey, 'list', page],
    queryFn: () => api.get<Paginated<Campaign>>('/admin/communications', { page, limit: 20 }),
    refetchInterval: (q) => (q.state.data?.items.some((c) => c.status !== 'DONE') ? 3000 : false),
  });

export const useCampaign = (id: string | null, page: number, status: RecipientStatus | '') =>
  useQuery({
    queryKey: [...campaignsKey, 'detail', id, page, status],
    queryFn: () => api.get<CampaignDetail>(`/admin/communications/${id}`, { page, limit: 20, status: status || undefined }),
    enabled: Boolean(id),
    refetchInterval: (q) => (q.state.data && q.state.data.campaign.status !== 'DONE' ? 3000 : false),
  });
