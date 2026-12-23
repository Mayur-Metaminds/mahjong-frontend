export type StaffRoleName =
  | 'SuperAdmin'
  | 'OrgOwner'
  | 'OrgAdmin'
  | 'StoreManager'
  | 'StoreStaff'
  | 'Customer';

export interface StaffUserRecord {
  id: string;
  userId?: string;
  name: string;
  email: string;
  phone: string;
  role: StaffRoleName | `custom_${string}`;
  roleLabel?: string;
  storeId?: string | null;
  storeScope: string;
  status: 'Active' | 'Disabled';
}

export interface RolePermissionEntry {
  id: string;
  role: StaffRoleName | `custom_${string}`;
  roleLabel?: string;
  scope: 'Platform' | 'Organization' | 'Store';
  description: string;
  permissions: string[];
}

export const INITIAL_STAFF_USERS: StaffUserRecord[] = [
  {
    id: 'u-1',
    name: 'Aarav Sharma',
    email: 'aarav@mahjeri.com',
    phone: '+91 98200 11223',
    role: 'OrgOwner',
    storeScope: 'All Stores',
    status: 'Active',
  },
  {
    id: 'u-2',
    name: 'Neha Verma',
    email: 'neha@mahjeri.com',
    phone: '+91 98200 44556',
    role: 'StoreManager',
    storeScope: 'Downtown Parlor',
    status: 'Active',
  },
  {
    id: 'u-3',
    name: 'Rohan Das',
    email: 'rohan@mahjeri.com',
    phone: '+91 98200 77889',
    role: 'StoreStaff',
    storeScope: 'Downtown Parlor',
    status: 'Active',
  },
];

export const INITIAL_ROLES_PERMISSIONS: RolePermissionEntry[] = [
  {
    id: 'r-1',
    role: 'OrgOwner',
    scope: 'Organization',
    description: 'Full organization, billing, store, and role administration.',
    permissions: [
      'manage:Organization',
      'manage:Store',
      'manage:Table',
      'manage:Booking',
      'manage:Event',
      'manage:Report',
      'manage:User',
    ],
  },
  {
    id: 'r-2',
    role: 'OrgAdmin',
    scope: 'Organization',
    description: 'Manage stores, inventory, bookings, events, and staff.',
    permissions: [
      'read:Organization',
      'manage:Store',
      'manage:Table',
      'manage:Booking',
      'manage:Event',
      'read:Report',
    ],
  },
  {
    id: 'r-3',
    role: 'StoreManager',
    scope: 'Store',
    description: 'Manage assigned store tables, slots, bookings, and staff.',
    permissions: [
      'read:Store',
      'manage:Table',
      'manage:Booking',
      'manage:Event',
      'read:Report',
      'read:Customer',
    ],
  },
  {
    id: 'r-4',
    role: 'StoreStaff',
    scope: 'Store',
    description: 'Front-desk check-in, table allotment, and payment recording.',
    permissions: [
      'read:Table',
      'create:Booking',
      'update:Booking',
      'read:Customer',
    ],
  },
  {
    id: 'r-5',
    role: 'Customer',
    scope: 'Platform',
    description: 'View own profile, booking history, and wallet balance.',
    permissions: ['read:Profile', 'update:Profile', 'read:Booking'],
  },
];
