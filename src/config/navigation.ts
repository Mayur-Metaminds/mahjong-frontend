import type { ComponentType } from 'react';
import {
  BarChart3,
  // Blocks,
  CalendarDays,
  Dice5,
  LayoutGrid,
  ReceiptText,
  Settings,
  ShieldCheck,
  Table2,
  Ticket,
  Users,
  UtensilsCrossed,
} from 'lucide-react';

export interface NavPermission {
  action: 'read' | 'create' | 'update' | 'delete' | 'manage';
  subject: string;
}

export interface NavChildItem {
  id: string;
  label: string;
  to: string;
  end?: boolean;
  permission?: NavPermission;
}

export interface NavItem {
  id: string;
  label: string;
  to?: string;
  end?: boolean;
  icon: ComponentType<{ className?: string }>;
  permission?: NavPermission;
  children?: NavChildItem[];
}

export interface NavSection {
  id: string;
  title: string;
  items: NavItem[];
}

export const SIDEBAR_NAVIGATION: NavSection[] = [
  {
    id: 'main',
    title: 'Main',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        icon: LayoutGrid,
        permission: { action: 'read', subject: 'Analytics' },
        children: [
          {
            id: 'overview',
            label: 'Overview',
            to: '/',
            end: true,
            permission: { action: 'read', subject: 'Analytics' },
          },
          {
            id: 'bookings-flow',
            label: 'Bookings',
            to: '/bookings',
            permission: { action: 'read', subject: 'Booking' },
          },
        ],
      },
      {
        id: 'tables',
        label: 'Seat Map',
        icon: Table2,
        permission: { action: 'read', subject: 'Table' },
        children: [
          {
            id: 'tables-view',
            label: 'View Table',
            to: '/tables',
            end: true,
            permission: { action: 'read', subject: 'Table' },
          },
          {
            id: 'tables-manage',
            label: 'Manage Table',
            to: '/tables/manage',
            permission: { action: 'manage', subject: 'Table' },
          },
          {
            id: 'tables-slots',
            label: 'Time Slots',
            to: '/tables/slots',
            permission: { action: 'manage', subject: 'Table' },
          },
          {
            id: 'tables-pricing',
            label: 'Pricing Rules',
            to: '/tables/pricing',
            permission: { action: 'manage', subject: 'Table' },
          },
        ],
      },
      /* {
        id: 'table-structures',
        label: 'Table Structures',
        to: '/table-structures',
        icon: Blocks,
        permission: { action: 'read', subject: 'Table' },
      }, */
      {
        id: 'games',
        label: 'Games',
        icon: Dice5,
        permission: { action: 'manage', subject: 'Store' },
        children: [
          {
            id: 'games-config',
            label: 'Game Config',
            to: '/games/config',
            permission: { action: 'manage', subject: 'Store' },
          },
          {
            id: 'games-levels',
            label: 'Game Levels',
            to: '/games/levels',
            permission: { action: 'manage', subject: 'Store' },
          },
        ],
      },
      {
        id: 'events',
        label: 'Events',
        icon: Ticket,
        permission: { action: 'read', subject: 'Event' },
        children: [
          {
            id: 'events-list',
            label: 'List Events',
            to: '/events',
            end: true,
            permission: { action: 'read', subject: 'Event' },
          },
          {
            id: 'events-bookings',
            label: 'Event Bookings',
            to: '/events/bookings',
            permission: { action: 'read', subject: 'Event' },
          },
          {
            id: 'events-create',
            label: 'Create Event',
            to: '/events/create',
            permission: { action: 'manage', subject: 'Event' },
          },
        ],
      },
      {
  id: 'food',
  label: 'Food',
  icon: UtensilsCrossed,
  children: [
    {
      id: 'food-orders',
      label: 'Food Orders',
      to: '/food/orders',
      permission: { action: 'read', subject: 'FoodOrder' },
      end: true,
    },
    {
      id: 'food-menu',
      label: 'Menu Items',
      to: '/food/menu',
      permission: { action: 'read', subject: 'FoodMenuItem' },
    },
    {
      id: 'food-categories',
      label: 'Categories',
      to: '/food/categories',
      permission: { action: 'read', subject: 'FoodCategory' },
    },
    {
      id: 'food-reports',
      label: 'Food Reports',
      to: '/food/reports',
      permission: { action: 'read', subject: 'FoodOrder' },
    },
  ],
},
      {
        id: 'customers',
        label: 'Customers',
        icon: Users,
        permission: { action: 'read', subject: 'Customer' },
        children: [
          {
            id: 'customers-list',
            label: 'Customers',
            to: '/customers',
            end: true,
            permission: { action: 'read', subject: 'Customer' },
          },
          {
            id: 'customers-memberships',
            label: 'Memberships',
            to: '/customers/memberships',
            permission: { action: 'read', subject: 'Membership' },
          },
        ],
      },
      {
        id: 'access',
        label: 'Users & Roles',
        icon: ShieldCheck,
        permission: { action: 'manage', subject: 'User' },
        children: [
          {
            id: 'access-users',
            label: 'Users',
            to: '/access/users',
            permission: { action: 'manage', subject: 'User' },
          },
          {
            id: 'access-roles',
            label: 'Roles & Permissions',
            to: '/access/roles',
            permission: { action: 'manage', subject: 'User' },
          },
        ],
      },
    ],
  },
  {
    id: 'management',
    title: 'Management',
    items: [
      {
        id: 'bookings-shortcut',
        label: 'Bookings',
        to: '/management/bookings',
        icon: CalendarDays,
        permission: { action: 'read', subject: 'Booking' },
      },
      {
        id: 'bills',
        label: 'Bills',
        to: '/bills',
        icon: ReceiptText,
        permission: { action: 'read', subject: 'Booking' },
      },
      {
        id: 'reports-shortcut',
        label: 'Reports',
        to: '/reports',
        icon: BarChart3,
        permission: { action: 'read', subject: 'Report' },
      },
      {
        id: 'settings',
        label: 'Store Settings',
        icon: Settings,
        permission: { action: 'manage', subject: 'Store' },
        children: [
          {
            id: 'settings-store',
            label: 'General',
            to: '/settings',
            end: true,
            permission: { action: 'manage', subject: 'Store' },
          },
          {
            id: 'settings-notifications',
            label: 'Notifications',
            to: '/settings/notifications',
            permission: { action: 'manage', subject: 'Store' },
          },
        ],
      },
    ],
  },
];

export type PermissionChecker = (permission?: NavPermission) => boolean;

const defaultAllowAll: PermissionChecker = () => true;

/**
 * Filters navigation sections and nested children using a CASL-compatible checker.
 * Defaults to allowing all items until auth/CASL integration is wired in.
 */
export function filterNavigationByPermission(
  sections: NavSection[],
  canAccess: PermissionChecker = defaultAllowAll,
): NavSection[] {
  return sections
    .map((section) => {
      const items = section.items
        .filter((item) => canAccess(item.permission))
        .map((item) => {
          if (!item.children) return item;
          const visibleChildren = item.children.filter((child) =>
            canAccess(child.permission),
          );
          return { ...item, children: visibleChildren };
        })
        .filter((item) => !item.children || item.children.length > 0);

      return { ...section, items };
    })
    .filter((section) => section.items.length > 0);
}
