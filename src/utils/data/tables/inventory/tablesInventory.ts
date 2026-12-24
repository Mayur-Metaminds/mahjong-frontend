import type { BookingParty } from '@/modules/bookings/api/bookingsApi';

export type SeatStatus = 'free' | 'booked' | 'held' | 'blocked';
export type PlayingAreaId = string;

export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export interface PlayingArea {
  id: PlayingAreaId;
  isPrivateLounge?: boolean;
  name: string;
}

export interface TimeSlot {
  id: string;
  label: string;
  start: string;
  end: string;
}

export interface TableSeat {
  id: string;
  seatNumber: 1 | 2 | 3 | 4;
  wind: 'East' | 'South' | 'West' | 'North';
  status: SeatStatus;
  playerName?: string;
  bookingId?: string | null;
  seatId?: string | null;
  playerPhone?: string | null;
  isOriginalBooker?: boolean;
  bookingParty?: BookingParty | null;
  playerSkill?: string;
  paymentSuccessful?: boolean;
}

export interface ParlorTable {
  id: string;
  name: string;
  areaId: PlayingAreaId;
  areaName: string;
  isVip?: boolean;
  configurationId?: string;
  pricingPlanId?: string | null;
  isBookable?: boolean;
  isShareable?: boolean;
  format: string;
  skillLevel?: string;
  slotId: string;
  bookingRef?: string;
  customBookingTime?: string;
  bookingType?: 'private' | 'open' | 'maintenance';
  maintenanceReason?: string;
  tableHolds?: { id: string; startsAt: string; endsAt: string }[];
  seats: TableSeat[];
  sku?: string;
}

export function getTableHoldLabel(table: ParlorTable) {
  if (table.tableHolds?.length) return 'Staff hold';
  if (table.seats.some(({ status }) => status === 'held')) return 'Seats held';
}

export function shouldShowTableBookings(table: ParlorTable) {
  return (
    table.seats.some(({ status }) => status === 'held') ||
    (table.seats.length > 0 &&
      table.seats.every(({ status }) => status !== 'free'))
  );
}

export const PREDEFINED_SLOTS: TimeSlot[] = [
  { id: 'slot-1', label: 'Morning (09:00 – 12:00)', start: '09:00', end: '12:00' },
  { id: 'slot-2', label: 'Afternoon (12:30 – 15:30)', start: '12:30', end: '15:30' },
  { id: 'slot-3', label: 'Evening (16:00 – 19:00)', start: '16:00', end: '19:00' },
  { id: 'slot-4', label: 'Night (19:30 – 22:30)', start: '19:30', end: '22:30' },
];

export function getSlotById(slotId: string): TimeSlot | undefined {
  return PREDEFINED_SLOTS.find((s) => s.id === slotId);
}

export const PLAYING_AREAS: PlayingArea[] = [
  { id: 'main-hall', name: 'Main Hall' },
  { id: 'vip-suite', name: 'VIP Suite' },
];

export const INITIAL_PARLOR_TABLES: ParlorTable[] = [
  {
    id: 'tbl-1',
    name: 'Table 01',
    areaId: 'main-hall',
    areaName: 'Main Hall',
    format: 'Hong Kong',
    skillLevel: 'Intermediate',
    slotId: 'slot-2',
    bookingRef: 'BK-1041',
    bookingType: 'private',
    seats: [
      { id: 't1-s1', seatNumber: 1, wind: 'East', status: 'booked', playerName: 'Wei Lin' },
      { id: 't1-s2', seatNumber: 2, wind: 'South', status: 'booked', playerName: 'Guest 2' },
      { id: 't1-s3', seatNumber: 3, wind: 'West', status: 'booked', playerName: 'Guest 3' },
      { id: 't1-s4', seatNumber: 4, wind: 'North', status: 'booked', playerName: 'Guest 4' },
    ],
  },
  {
    id: 'tbl-2',
    name: 'Table 02',
    areaId: 'main-hall',
    areaName: 'Main Hall',
    format: 'Singaporean',
    skillLevel: 'Beginner',
    slotId: 'slot-2',
    bookingRef: 'BK-1042',
    bookingType: 'open',
    seats: [
      { id: 't2-s1', seatNumber: 1, wind: 'East', status: 'booked', playerName: 'Mei Tan' },
      { id: 't2-s2', seatNumber: 2, wind: 'South', status: 'booked', playerName: 'Arjun R.' },
      { id: 't2-s3', seatNumber: 3, wind: 'West', status: 'held', playerName: 'Checkout Hold' },
      { id: 't2-s4', seatNumber: 4, wind: 'North', status: 'free' },
    ],
  },
  {
    id: 'tbl-3',
    name: 'Table 03',
    areaId: 'main-hall',
    areaName: 'Main Hall',
    format: 'American',
    slotId: 'slot-2',
    seats: [
      { id: 't3-s1', seatNumber: 1, wind: 'East', status: 'free' },
      { id: 't3-s2', seatNumber: 2, wind: 'South', status: 'free' },
      { id: 't3-s3', seatNumber: 3, wind: 'West', status: 'free' },
      { id: 't3-s4', seatNumber: 4, wind: 'North', status: 'free' },
    ],
  },
  {
    id: 'tbl-4',
    name: 'Table 04',
    areaId: 'main-hall',
    areaName: 'Main Hall',
    format: 'Hong Kong',
    slotId: 'slot-2',
    bookingType: 'maintenance',
    maintenanceReason: 'Auto-shuffler calibration & turnaround',
    seats: [
      { id: 't4-s1', seatNumber: 1, wind: 'East', status: 'blocked' },
      { id: 't4-s2', seatNumber: 2, wind: 'South', status: 'blocked' },
      { id: 't4-s3', seatNumber: 3, wind: 'West', status: 'blocked' },
      { id: 't4-s4', seatNumber: 4, wind: 'North', status: 'blocked' },
    ],
  },
  {
    id: 'tbl-5',
    name: 'Table 05',
    areaId: 'main-hall',
    areaName: 'Main Hall',
    format: 'Singaporean',
    skillLevel: 'Intermediate',
    slotId: 'slot-2',
    bookingRef: 'BK-1046',
    bookingType: 'open',
    seats: [
      { id: 't5-s1', seatNumber: 1, wind: 'East', status: 'booked', playerName: 'Riya K.' },
      { id: 't5-s2', seatNumber: 2, wind: 'South', status: 'free' },
      { id: 't5-s3', seatNumber: 3, wind: 'West', status: 'free' },
      { id: 't5-s4', seatNumber: 4, wind: 'North', status: 'free' },
    ],
  },
  {
    id: 'tbl-6',
    name: 'Table 06',
    areaId: 'main-hall',
    areaName: 'Main Hall',
    format: 'American',
    slotId: 'slot-2',
    seats: [
      { id: 't6-s1', seatNumber: 1, wind: 'East', status: 'free' },
      { id: 't6-s2', seatNumber: 2, wind: 'South', status: 'free' },
      { id: 't6-s3', seatNumber: 3, wind: 'West', status: 'free' },
      { id: 't6-s4', seatNumber: 4, wind: 'North', status: 'free' },
    ],
  },
  {
    id: 'tbl-7',
    name: 'VIP Jade',
    areaId: 'vip-suite',
    areaName: 'VIP Suite',
    format: 'Singaporean',
    skillLevel: 'Advanced',
    slotId: 'slot-2',
    bookingRef: 'BK-1045',
    bookingType: 'private',
    seats: [
      { id: 't7-s1', seatNumber: 1, wind: 'East', status: 'booked', playerName: 'Chloe Ng' },
      { id: 't7-s2', seatNumber: 2, wind: 'South', status: 'booked', playerName: 'Guest 2' },
      { id: 't7-s3', seatNumber: 3, wind: 'West', status: 'booked', playerName: 'Guest 3' },
      { id: 't7-s4', seatNumber: 4, wind: 'North', status: 'booked', playerName: 'Guest 4' },
    ],
  },
  {
    id: 'tbl-8',
    name: 'VIP Amber',
    areaId: 'vip-suite',
    areaName: 'VIP Suite',
    format: 'American',
    slotId: 'slot-2',
    seats: [
      { id: 't8-s1', seatNumber: 1, wind: 'East', status: 'free' },
      { id: 't8-s2', seatNumber: 2, wind: 'South', status: 'free' },
      { id: 't8-s3', seatNumber: 3, wind: 'West', status: 'free' },
      { id: 't8-s4', seatNumber: 4, wind: 'North', status: 'free' },
    ],
  },
  {
    id: 'tbl-9',
    name: 'VIP Ruby',
    areaId: 'vip-suite',
    areaName: 'VIP Suite',
    format: 'Hong Kong',
    skillLevel: 'Intermediate',
    slotId: 'slot-2',
    bookingRef: 'BK-1047',
    bookingType: 'private',
    seats: [
      { id: 't9-s1', seatNumber: 1, wind: 'East', status: 'booked', playerName: 'Dev P.' },
      { id: 't9-s2', seatNumber: 2, wind: 'South', status: 'booked', playerName: 'Guest 2' },
      { id: 't9-s3', seatNumber: 3, wind: 'West', status: 'booked', playerName: 'Guest 3' },
      { id: 't9-s4', seatNumber: 4, wind: 'North', status: 'booked', playerName: 'Guest 4' },
    ],
  },
  {
    id: 'tbl-10',
    name: 'VIP Sapphire',
    areaId: 'vip-suite',
    areaName: 'VIP Suite',
    format: 'Singaporean',
    slotId: 'slot-2',
    seats: [
      { id: 't10-s1', seatNumber: 1, wind: 'East', status: 'free' },
      { id: 't10-s2', seatNumber: 2, wind: 'South', status: 'free' },
      { id: 't10-s3', seatNumber: 3, wind: 'West', status: 'free' },
      { id: 't10-s4', seatNumber: 4, wind: 'North', status: 'free' },
    ],
  },
  {
    id: 'tbl-11',
    name: 'Table 01',
    areaId: 'main-hall',
    areaName: 'Main Hall',
    format: 'Hong Kong',
    slotId: 'slot-1',
    seats: [
      { id: 't11-s1', seatNumber: 1, wind: 'East', status: 'free' },
      { id: 't11-s2', seatNumber: 2, wind: 'South', status: 'free' },
      { id: 't11-s3', seatNumber: 3, wind: 'West', status: 'free' },
      { id: 't11-s4', seatNumber: 4, wind: 'North', status: 'free' },
    ],
  },
  {
    id: 'tbl-12',
    name: 'Table 02',
    areaId: 'main-hall',
    areaName: 'Main Hall',
    format: 'Singaporean',
    slotId: 'slot-3',
    bookingRef: 'BK-1048',
    bookingType: 'open',
    seats: [
      { id: 't12-s1', seatNumber: 1, wind: 'East', status: 'booked', playerName: 'Karan M.' },
      { id: 't12-s2', seatNumber: 2, wind: 'South', status: 'booked', playerName: 'Neha S.' },
      { id: 't12-s3', seatNumber: 3, wind: 'West', status: 'free' },
      { id: 't12-s4', seatNumber: 4, wind: 'North', status: 'free' },
    ],
  },
  {
    id: 'tbl-13',
    name: 'VIP Jade',
    areaId: 'vip-suite',
    areaName: 'VIP Suite',
    format: 'American',
    slotId: 'slot-4',
    seats: [
      { id: 't13-s1', seatNumber: 1, wind: 'East', status: 'free' },
      { id: 't13-s2', seatNumber: 2, wind: 'South', status: 'free' },
      { id: 't13-s3', seatNumber: 3, wind: 'West', status: 'free' },
      { id: 't13-s4', seatNumber: 4, wind: 'North', status: 'free' },
    ],
  },
];
