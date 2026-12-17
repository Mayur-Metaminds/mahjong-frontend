import { Suspense } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Building2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Radio,
  Webhook,
} from 'lucide-react';
import { useAppSelector } from '@/app/hooks';
import { Button, ErrorBoundary, PageSkeleton, ThemeToggle } from '@/components';
import { useSignOut } from '@/modules/session/portalSession';

const links = [
  {
    to: '/platform-portal',
    label: 'Overview',
    icon: LayoutDashboard,
    end: true,
  },
  {
    to: '/platform-portal/organizations',
    label: 'Organizations',
    icon: Building2,
  },
  {
    to: '/platform-portal/monitoring/webhooks',
    label: 'Payment webhooks',
    icon: Webhook,
  },
  {
    to: '/platform-portal/monitoring/notifications',
    label: 'Notification delivery',
    icon: Radio,
  },
  {
    to: '/platform-portal/audit-logs',
    label: 'Audit log',
    icon: ClipboardList,
  },
];

export default function PlatformLayout() {
  const signOut = useSignOut();
  const email = useAppSelector((state) => state.session.userEmail);
  return (
    <div className="min-h-screen bg-[var(--bg-muted)] text-[var(--text-primary)]">
      <header className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-[90rem] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <NavLink
            to="/platform-portal"
            className="flex items-center gap-2.5 font-semibold"
          >
            <span className="block h-7 w-7 overflow-hidden rounded-full">
              <img
                src="/assets/logo-m.png"
                alt="Mahjerie"
                className="h-full w-full scale-[1.18] object-cover"
              />
            </span>
            Platform owner
          </NavLink>
          <div className="flex items-center gap-3">
            {email && (
              <span className="typo-caption hidden sm:inline">{email}</span>
            )}
            <ThemeToggle />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={signOut}
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </Button>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-[90rem] gap-4 px-4 py-5 sm:px-6 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8">
        <nav
          aria-label="Platform navigation"
          className="flex flex-wrap gap-1.5 self-start md:sticky md:top-5 md:flex-col"
        >
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive
                    ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" /> {label}
            </NavLink>
          ))}
        </nav>
        <main className="min-w-0">
          <ErrorBoundary level="screen">
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
