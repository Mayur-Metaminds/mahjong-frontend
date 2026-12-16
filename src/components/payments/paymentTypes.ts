export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'NetBanking';

export interface PaymentInput {
  paymentMethod?: PaymentMethod;
  paymentRef?: string;
  payments?: {
    method: PaymentMethod;
    amountMinorUnits: number;
    paymentRef?: string;
  }[];
  allowPartial?: boolean;
}

export interface PaymentTransaction {
  id: string;
  direction: 'payment' | 'refund';
  mode: string;
  method: PaymentMethod | null;
  status: 'pending' | 'successful' | 'failed' | 'cancelled' | 'expired';
  amountMinorUnits: number;
  paymentRef: string | null;
  provider: string;
  providerLinkId: string | null;
  paymentLinkUrl: string | null;
  expiresAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
}
