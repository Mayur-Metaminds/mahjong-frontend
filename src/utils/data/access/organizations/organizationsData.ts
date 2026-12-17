export interface OrganizationRecord {
  id: string;
  name: string;
  ownerUserId: string;
  ownerEmail: string;
  storesCount: number;
  createdAt: string;
}

export type OwnerInvitationStatus =
  | 'pending'
  | 'accepted'
  | 'cancelled'
  | 'expired';

export interface OwnerInvitationRecord {
  id: string;
  name: string;
  ownerEmail: string;
  status: OwnerInvitationStatus;
  expiresAt: string;
}

export interface SearchableOwnerUser {
  id: string;
  name: string;
  email: string;
}

export const SEARCHABLE_OWNER_USERS: SearchableOwnerUser[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Aarav Mehta',
    email: 'aarav@mahjeri.com',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Elena Lin',
    email: 'owner@emeraldtile.com',
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Marcus Tan',
    email: 'marcus@jadehouse.sg',
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    name: 'Priya Nair',
    email: 'priya@windparlor.in',
  },
];

export const INITIAL_ORGANIZATIONS: OrganizationRecord[] = [
  {
    id: 'org-1',
    name: 'Mahjerie Parlor Group',
    ownerUserId: '11111111-1111-4111-8111-111111111111',
    ownerEmail: 'aarav@mahjeri.com',
    storesCount: 2,
    createdAt: '2026-12-01',
  },
  {
    id: 'org-2',
    name: 'Emerald Tile Club',
    ownerUserId: '22222222-2222-4222-8222-222222222222',
    ownerEmail: 'owner@emeraldtile.com',
    storesCount: 1,
    createdAt: '2026-12-05',
  },
];

export const INITIAL_OWNER_INVITATIONS: OwnerInvitationRecord[] = [
  {
    id: 'inv-1',
    name: 'Jade House Parlor',
    ownerEmail: 'marcus@jadehouse.sg',
    status: 'pending',
    expiresAt: '2026-12-18',
  },
  {
    id: 'inv-2',
    name: 'Emerald Tile Club',
    ownerEmail: 'owner@emeraldtile.com',
    status: 'accepted',
    expiresAt: '2026-12-12',
  },
];
