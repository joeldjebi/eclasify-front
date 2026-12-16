import type { PayoutMethod, WithdrawalStatus } from "@/api/withdrawals";
import { withdrawalColor } from "@/api/withdrawals";

export const withdrawalStatus: Record<
  WithdrawalStatus,
  { label: string; color: string }
> = {
  REQUESTED: { label: "À examiner", color: withdrawalColor.REQUESTED },
  APPROVED: { label: "Approuvé, à payer", color: withdrawalColor.APPROVED },
  PROCESSING: { label: "En cours", color: withdrawalColor.PROCESSING },
  PAID: { label: "Payé", color: withdrawalColor.PAID },
  REJECTED: { label: "Refusé", color: withdrawalColor.REJECTED },
  FAILED: { label: "Échec", color: withdrawalColor.FAILED },
  CANCELLED: { label: "Annulé", color: withdrawalColor.CANCELLED },
};

export const payoutMethodLabels: Record<PayoutMethod, string> = {
  MOBILE_MONEY: "Mobile Money",
  BANK_TRANSFER: "Virement bancaire",
};

export const ledgerTypeLabels: Record<string, string> = {
  PAYMENT_RECEIVED: "Semence reçue",
  PLATFORM_COMMISSION: "Commission",
  PROVIDER_FEE: "Frais du prestataire",
  PARENT_SHARE_OUT: "Part reversée",
  PARENT_SHARE_IN: "Part reçue",
  WITHDRAWAL: "Retrait (réserve)",
  WITHDRAWAL_REVERSAL: "Retrait libéré",
  REFUND: "Remboursement",
  ADJUSTMENT: "Ajustement",
};
