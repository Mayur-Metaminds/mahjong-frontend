import { Suspense, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAppDispatch } from '@/app/hooks';
import { openBookingModal } from '@/modules/bookings/store/bookingsSlice';
import {
  Button,
  ErrorBoundary,
  PageSkeleton,
  Sidebar,
  ThemeToggle,
} from '@/components';
import { SIDEBAR_NAVIGATION } from '@/config/navigation';
import { useSignOut } from '@/modules/session/portalSession';
import { TenantSwitcher } from '@/modules/session/TenantSwitcher';
import { useStorePath } from '@/modules/session/storePath';
import { useStoreFeatures } from '@/modules/session/useStoreFeatures';
import { FoodOrderPosModal } from '@/modules/food';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';

export function DashboardLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [foodOrderOpen, setFoodOrderOpen] = useState(false);
  const navigate = useNavigate();
  const path = useStorePath();
  const dispatch = useAppDispatch();
  const handleSignOut = useSignOut();
  const foodEnabled = useStoreFeatures().enabled('food_pos_enabled');
  const canReadBills = useTenantAccess().allows('read', 'Booking', 'store');
  const navigation = SIDEBAR_NAVIGATION.map((section) => ({
    ...section,
    items: section.items
      .filter(({ id }) => foodEnabled || id !== 'food')
      .filter(({ id }) => canReadBills || id !== 'bills')
      .map((item) => ({
        ...item,
        to: item.to ? path(item.to) : undefined,
        children: item.children?.map((child) => ({
          ...child,
          to: path(child.to),
        })),
      })),
  }));

  return (
    <div className="flex min-h-full gap-4 p-3 text-[var(--text-primary)]">
      <div className="relative z-50 hidden md:sticky md:top-3 md:block md:h-[calc(100vh-1.5rem)] md:self-start">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          navigation={navigation}
          onQuickAction={() => {
            navigate(path('management/bookings'));
            dispatch(openBookingModal());
          }}
          onFoodOrderAction={
            foodEnabled ? () => setFoodOrderOpen(true) : undefined
          }
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-card card-gradient-one flex h-[var(--topbar-height)] items-center justify-between rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-5 shadow-[var(--shadow-sm)]">
          <TenantSwitcher />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button size="sm" variant="secondary" onClick={handleSignOut}>
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[var(--content-max-width)] flex-1 py-6 px-2">
          <ErrorBoundary level="screen">
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      {foodEnabled && (
        <FoodOrderPosModal
          open={foodOrderOpen}
          onClose={() => setFoodOrderOpen(false)}
        />
      )}
    </div>
  );
}
