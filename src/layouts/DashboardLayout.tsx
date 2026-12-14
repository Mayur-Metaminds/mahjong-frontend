import { signOut } from '@/modules/session/sessionApi';
import { Suspense, useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { restoreBrowserSession } from '@/app/store';
import { openBookingModal } from '@/modules/bookings/store/bookingsSlice';
import { signedOut } from '@/modules/session/sessionSlice';
import {
  Button,
  Card,
  ErrorBoundary,
  PageSkeleton,
  Sidebar,
  ThemeToggle,
} from '@/components';
import {
  SIDEBAR_NAVIGATION,
  SUPER_ADMIN_NAVIGATION,
} from '@/config/navigation';
import { TenantSwitcher } from '@/modules/session/TenantSwitcher';
import { FoodOrderPosModal } from '@/modules/food';

export function DashboardLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [foodOrderOpen, setFoodOrderOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const dispatch = useAppDispatch();
  const portalRole = useAppSelector((s) => s.session.portalRole);
  const userEmail = useAppSelector((s) => s.session.userEmail);

  const { tokens, sessionId, organizationId, storeId, restoration } =
    useAppSelector((s) => s.session);
  const handleSignOut = () => {
    if (tokens) void signOut(tokens.refreshToken).catch(() => undefined);
    dispatch(signedOut());
    navigate('/login');
  };

  if (restoration === 'pending') {
    return (
      <div role="status" aria-label="Restoring session">
        <PageSkeleton />
      </div>
    );
  }
  if (restoration === 'failed') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-6">
        <Card className="space-y-4">
          <p role="alert">Could not restore your session.</p>
          <div className="flex gap-2">
            <Button onClick={() => void restoreBrowserSession()}>Retry</Button>
            <Button variant="secondary" onClick={handleSignOut}>
              Sign out
            </Button>
          </div>
        </Card>
      </div>
    );
  }
  if (!tokens) return <Navigate to="/login" replace />;

  const isSuperAdmin = portalRole === 'super_admin';

  if (isSuperAdmin && !pathname.startsWith('/super-admin')) {
    return <Navigate to="/super-admin/organizations" replace />;
  }

  if (!isSuperAdmin && pathname.startsWith('/super-admin')) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="flex min-h-screen gap-4 bg-[var(--bg-canvas)] p-3 text-[var(--text-primary)]">
      {/* Collapsible Glassmorphic Sidebar */}
      <div className="hidden md:sticky md:top-3 md:block md:h-[calc(100vh-1.5rem)] md:self-start">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          navigation={
            isSuperAdmin ? SUPER_ADMIN_NAVIGATION : SIDEBAR_NAVIGATION
          }
          user={
            isSuperAdmin
              ? {
                  name: userEmail ?? 'Platform Admin',
                  role: 'SuperAdmin',
                  initials: 'SA',
                }
              : undefined
          }
          onQuickAction={
            isSuperAdmin
              ? undefined
              : () => {
                  navigate('/management/bookings');
                  dispatch(openBookingModal());
                }
          }
          onFoodOrderAction={
            isSuperAdmin ? undefined : () => setFoodOrderOpen(true)
          }
        />
      </div>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navbar */}
        <header className="glass-card card-gradient-one flex h-[var(--topbar-height)] items-center justify-between rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-5 shadow-[var(--shadow-sm)]">
          {isSuperAdmin ? (
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <ShieldCheck className="h-4 w-4 text-[var(--icon-accent)]" />
              <span>Platform Multi-Tenant Portal</span>
            </div>
          ) : (
            <TenantSwitcher />
          )}
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button size="sm" variant="secondary" onClick={handleSignOut}>
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>
          </div>
        </header>

        {/* Single-Page Outlet with Screen-Level Error & Lazy Suspense */}
        <main className="mx-auto w-full max-w-[var(--content-max-width)] flex-1 py-6 px-2">
          <ErrorBoundary level="screen">
            <Suspense fallback={<PageSkeleton />}>
              <Outlet key={`${sessionId}:${organizationId}:${storeId}`} />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      {!isSuperAdmin && (
        <FoodOrderPosModal
          open={foodOrderOpen}
          onClose={() => setFoodOrderOpen(false)}
        />
      )}
    </div>
  );
}
