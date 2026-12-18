// Console Super Admin : FineoPay PSP (configuration, solde en lecture seule, webhook). Aucun transfert.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';

export interface PspStatus {
  configured: boolean;
  environment: 'sandbox' | 'live';
  webhookSecretConfigured: boolean;
  webhookUrl: string;
  channels: { code: string; name: string; type: string }[];
  /** live : lus chez FineoPay ; default : liste de repli (appel en échec) ; unavailable : non configuré */
  channelsSource: 'live' | 'default' | 'unavailable';
}

export interface PspBalanceItem {
  currency: string;
  provider: { available: number; ledger: number | null; updatedAt: string | null } | null;
  ours: { total: number; ledger: number; reserved: number };
  /** Solde FineoPay disponible − notre total */
  gap: number | null;
}

export interface PspBalance {
  enabled: boolean;
  configured: boolean;
  pspCountries: number;
  items: PspBalanceItem[];
  error: string | null;
}

export const usePspStatus = (enabled = true) =>
  useQuery({
    queryKey: ['admin', 'psp', 'status'],
    queryFn: () => api.get<PspStatus>('/admin/payments/fineopay-psp/status'),
    enabled,
    staleTime: 30_000,
  });

export const usePspBalance = () =>
  useQuery({
    queryKey: ['admin', 'psp', 'balance'],
    queryFn: () => api.get<PspBalance>('/admin/payments/fineopay-psp/balance'),
    staleTime: 60_000,
    retry: false,
  });

/** Enregistre le webhook chez FineoPay : action manuelle du Super Admin. */
export const useRegisterPspWebhook = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ registered: boolean; webhookUrl: string }>('/admin/payments/fineopay-psp/register-webhook'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'psp'] }),
  });
};
