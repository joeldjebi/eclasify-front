// Lives relayés sur Eclesify : plateformes, statuts et textes d'aide.
import { IconBrandFacebookFilled, IconBrandTiktokFilled, IconBrandYoutubeFilled, type Icon } from '@tabler/icons-react';
import type { LiveManaged, LivePlatform, LiveStatus } from '@/api/types';
import { translatedBadges, translatedLabels } from '@/i18n';

export const livePlatforms: Record<LivePlatform, { label: string; icon: Icon; color: string }> = {
  YOUTUBE: { label: 'YouTube', icon: IconBrandYoutubeFilled, color: '#FF0033' },
  FACEBOOK: { label: 'Facebook', icon: IconBrandFacebookFilled, color: '#1877F2' },
  TIKTOK: { label: 'TikTok', icon: IconBrandTiktokFilled, color: '#111111' },
};

export const liveStatusLabels: Record<LiveStatus, { label: string; color: string }> = translatedBadges('lives.status', {
  LIVE: 'red',
  SCHEDULED: 'blue',
  ENDED: 'gray',
});

/** Où copier le lien du live sur chaque plateforme (mots simples). */
export const liveLinkHelp: Record<LivePlatform, string> = translatedLabels('lives.linkHelp', ['YOUTUBE', 'FACEBOOK', 'TIKTOK']);

/** Date utile d'un live : début réel, date prévue ou fin. */
export function liveMainDate(l: Pick<LiveManaged, 'status' | 'scheduledAt' | 'startedAt' | 'endedAt'>): string | null {
  if (l.status === 'LIVE') return l.startedAt ?? l.scheduledAt;
  if (l.status === 'SCHEDULED') return l.scheduledAt;
  return l.startedAt ?? l.scheduledAt ?? l.endedAt;
}

/** « @monEglise » ou « https://tiktok.com/@monEglise » → « monEglise ». */
export function normalizeTiktokUsername(value: string): string {
  const v = value.trim();
  const fromUrl = /tiktok\.com\/@([^/?#\s]+)/i.exec(v);
  return (fromUrl ? fromUrl[1] : v).replace(/^@+/, '').trim();
}

export const TIKTOK_USERNAME_PATTERN = /^[A-Za-z0-9._]{2,24}$/;
