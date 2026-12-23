import type { TaxTotals } from '@/modules/taxes/taxesApi';
import type { BookingGroup } from '@/modules/bookings/api/bookingsApi';
import type { PaymentTransaction } from '@/components/payments/paymentTypes';

export type MahjongFormat = 'American' | 'Singaporean' | 'Hong Kong';
export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type BookingFlowType = 'private' | 'open_host' | 'open_join';
export type PaymentStatus =
  | 'Successful'
  | 'Pending'
  | 'Partially paid'
  | 'Failed'
  | 'Refund pending'
  | 'Refunded'
  | 'Cancelled'
  | '—';
export type BookingStatus =
  | 'Confirmed'
  | 'Waitlisted'
  | 'Cancelled'
  | 'Held'
  | 'Checked in'
  | 'Completed'
  | 'No-show';

export interface BookingRecord extends TaxTotals {
  group?: Omit<BookingGroup, 'bookings'> & {
    bookings: (BookingGroup['bookings'][number] & { tableName: string })[];
  };
  discountAmountMinorUnits?: number;
  discountReason?: string | null;
  id: string;
  ref: string;
  flow: BookingFlowType;
  hostName: string;
  format: string;
  skill: string;
  slotLabel: string;
  tableName: string;
  slotDate: string | null;
  seatsBooked: number;
  seatNumbers?: number[];
  maxSeats: number;
  amountInr: number;
  paymentStatus: PaymentStatus;
  paymentMode?: 'pay_now' | 'pay_later' | 'upi_link';
  paymentMethod?: 'UPI' | 'NetBanking' | 'Card' | 'Cash' | 'Wallet';
  paymentRef?: string;
  payments?: PaymentTransaction[];
  paidAmountMinorUnits?: number;
  remainingAmountMinorUnits?: number;
  status: BookingStatus;
  whatsappInviteUrl?: string;
}

export interface WaitlistEntry {
  id: string;
  playerName: string;
  slotLabel: string;
  format: MahjongFormat;
  skill: SkillLevel;
  seatsNeeded: number;
  requestedAt: string;
}

export const INITIAL_BOOKINGS: BookingRecord[] = [
  {
    id: 'b-1',
    ref: 'BK-1041',
    flow: 'private',
    hostName: 'Wei Lin',
    format: 'Hong Kong',
    skill: 'Intermediate',
    slotDate: '2026-12-23',
    slotLabel: 'Afternoon (12:30 – 15:30)',
    tableName: 'Table 01',
    seatsBooked: 4,
    seatNumbers: [1, 2, 3, 4],
    maxSeats: 4,
    amountInr: 2400,
    paymentStatus: 'Successful',
    status: 'Confirmed',
  },
  {
    id: 'b-2',
    ref: 'BK-1042',
    flow: 'open_host',
    hostName: 'Mei Tan',
    format: 'Singaporean',
    skill: 'Beginner',
    slotDate: '2026-12-23',
    slotLabel: 'Afternoon (12:30 – 15:30)',
    tableName: 'Table 02',
    seatsBooked: 2,
    seatNumbers: [1, 2],
    maxSeats: 4,
    amountInr: 1200,
    paymentStatus: 'Successful',
    status: 'Confirmed',
    whatsappInviteUrl:
      'https://wa.me/?text=Join%20my%20Singaporean%20Mahjong%20table%20(BK-1042)%20at%20Downtown%20Store!',
  },
  {
    id: 'b-3',
    ref: 'BK-1045',
    flow: 'private',
    hostName: 'Chloe Ng',
    format: 'Singaporean',
    skill: 'Advanced',
    slotDate: '2026-12-23',
    slotLabel: 'Afternoon (12:30 – 15:30)',
    tableName: 'VIP Jade',
    seatsBooked: 4,
    seatNumbers: [1, 2, 3, 4],
    maxSeats: 4,
    amountInr: 2400,
    paymentStatus: 'Pending',
    status: 'Confirmed',
  },
];

export const INITIAL_WAITLIST: WaitlistEntry[] = [
  {
    id: 'wl-1',
    playerName: 'Rohan Kapoor',
    slotLabel: 'Evening (16:00 – 19:00)',
    format: 'American',
    skill: 'Beginner',
    seatsNeeded: 2,
    requestedAt: '11:45 AM',
  },
];
