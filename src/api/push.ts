// Console Super Admin : notifications push aux fidèles (Firebase Cloud Messaging).
import { useQuery } from "@tanstack/react-query";
import { api } from "./client";
import type { Paginated } from "./types";

export type PushAudienceMode = "all" | "group" | "users" | "auto";
export type PushCampaignKind = "MANUAL" | "AUTO" | "AUTO_DISCOVERY";
export type PushKindFilter = "" | "manual" | "auto";
export type PushPlatform = "IOS" | "ANDROID";

export interface PushAudience {
  mode: PushAudienceMode;
  countries?: string[];
  cities?: string[];
  organizationIds?: string[];
  branchIds?: string[];
  activity?: { state: "active" | "inactive"; days: number };
  platforms?: PushPlatform[];
  userIds?: string[];
  /** Automatiques : type et identifiants des contenus annoncés */
  type?: "teaching" | "live";
  itemIds?: string[];
}

export interface PushAudienceSummary {
  recipients: number;
  devices: number;
  platforms: Partial<Record<PushPlatform, number>>;
  sample: string[];
}

export type PushCampaignStatus =
  "SCHEDULED" | "QUEUED" | "SENDING" | "DONE" | "CANCELED";
export type PushDeliveryStatus = "PENDING" | "SENDING" | "SENT" | "FAILED";

export interface PushCampaign {
  id: string;
  title: string;
  body: string;
  imageUrl: string | null;
  route: string | null;
  lang: "fr" | "en" | null;
  filters: PushAudience;
  kind: PushCampaignKind;
  status: PushCampaignStatus;
  scheduledAt: string | null;
  recipientCount: number;
  deviceCount: number;
  sentCount: number;
  failedCount: number;
  openedCount: number;
  pendingCount: number;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  createdBy?: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
  } | null;
}

export interface PushDelivery {
  id: string;
  userId: string;
  status: PushDeliveryStatus;
  attempts: number;
  error: string | null;
  sentAt: string | null;
}

export interface PushCampaignDetail {
  campaign: PushCampaign;
  deliveries: Paginated<PushDelivery>;
}

export const pushKey = ["admin", "push"] as const;

export const usePushStatus = () =>
  useQuery({
    queryKey: [...pushKey, "status"],
    queryFn: () =>
      api.get<{ available: boolean; driver: string }>("/admin/push/status"),
  });

const running = (s: PushCampaignStatus) => s === "QUEUED" || s === "SENDING";

/** Historique : se rafraîchit tant qu'une campagne est en cours d'envoi. */
export const usePushCampaigns = (page: number, kind: PushKindFilter = "") =>
  useQuery({
    queryKey: [...pushKey, "list", page, kind],
    queryFn: () =>
      api.get<Paginated<PushCampaign>>("/admin/push/campaigns", {
        page,
        limit: 20,
        kind: kind || undefined,
      }),
    refetchInterval: (q) =>
      q.state.data?.items.some((c) => running(c.status)) ? 3000 : false,
  });

export const usePushCampaign = (
  id: string | null,
  page: number,
  status: PushDeliveryStatus | "",
) =>
  useQuery({
    queryKey: [...pushKey, "detail", id, page, status],
    queryFn: () =>
      api.get<PushCampaignDetail>(`/admin/push/campaigns/${id}`, {
        page,
        limit: 20,
        status: status || undefined,
      }),
    enabled: Boolean(id),
    refetchInterval: (q) =>
      q.state.data && running(q.state.data.campaign.status) ? 3000 : false,
  });
