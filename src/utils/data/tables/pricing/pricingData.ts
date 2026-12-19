export interface BaseTablePricing {
  id: string;
  taxRuleId?: string | null;
  tableType: 'Normal' | 'VIP' | 'Premium' | 'Private Room';
  label: string;
  allowsSingleSeat: boolean;
  privateTablePriceInr: number | null;
  openSeatPriceInr: number | null;
}

export interface WeekdayPricingRule {
  id: string;
  taxRuleId?: string | null;
  name: string;
  days: Array<'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun'>;
  slotLabel: string;
  normalSeatPriceInr: number;
  normalPrivatePriceInr: number;
  vipPrivatePriceInr: number;
  isActive: boolean;
}

export interface SpecialDatePricingRule {
  id: string;
  taxRuleId?: string | null;
  date: string;
  slotLabel: string;
  reason: string;
  normalSeatPriceInr: number;
  normalPrivatePriceInr: number;
  vipPrivatePriceInr: number;
  isActive: boolean;
}

export const INITIAL_BASE_PRICING: BaseTablePricing[] = [
  {
    id: 'base-normal',
    tableType: 'Normal',
    label: 'Main Hall (Normal Table)',
    allowsSingleSeat: true,
    privateTablePriceInr: 2200,
    openSeatPriceInr: 600,
  },
  {
    id: 'base-vip',
    tableType: 'VIP',
    label: 'VIP Suite (Full Table Only)',
    allowsSingleSeat: false,
    privateTablePriceInr: 3600,
    openSeatPriceInr: null,
  },
];

export const INITIAL_WEEKDAY_RULES: WeekdayPricingRule[] = [
  {
    id: 'wk-1',
    name: 'Weekday Daytime',
    days: ['Mon', 'Tue', 'Wed', 'Thu'],
    slotLabel: 'Morning (09:00 – 12:00)',
    normalSeatPriceInr: 500,
    normalPrivatePriceInr: 1800,
    vipPrivatePriceInr: 3200,
    isActive: true,
  },
  {
    id: 'wk-2',
    name: 'Weekend Peak',
    days: ['Fri', 'Sat', 'Sun'],
    slotLabel: 'Night (19:30 – 22:30)',
    normalSeatPriceInr: 750,
    normalPrivatePriceInr: 2800,
    vipPrivatePriceInr: 4200,
    isActive: true,
  },
];

export const INITIAL_SPECIAL_DATE_PRICING: SpecialDatePricingRule[] = [
  {
    id: 'sp-1',
    date: '2026-12-25',
    slotLabel: 'All Slots',
    reason: 'Christmas Holiday Pricing',
    normalSeatPriceInr: 850,
    normalPrivatePriceInr: 3200,
    vipPrivatePriceInr: 4800,
    isActive: true,
  },
  {
    id: 'sp-2',
    date: '2026-12-31',
    slotLabel: 'Night (19:30 – 22:30)',
    reason: "New Year's Eve Peak",
    normalSeatPriceInr: 1100,
    normalPrivatePriceInr: 4000,
    vipPrivatePriceInr: 5500,
    isActive: true,
  },
];
