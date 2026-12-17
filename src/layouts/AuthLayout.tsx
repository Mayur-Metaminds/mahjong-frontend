import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { Card, ErrorBoundary, PageSkeleton, ThemeToggle } from '@/components';

export function AuthLayout() {
  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <Card className="w-full max-w-md p-6">
        <div className="mb-6 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] text-sm font-bold text-[var(--color-primary-foreground)]">
            {/* M */}
            <img
      src="/logo-m.png"
      alt="Brand Logo"
      className="h-full w-full object-contain"
      draggable={false}
    />
          </div>
          <div>
            <p className="typo-h3">Mahjerie</p>
            <p className="typo-caption">Parlor Booking & Management</p>
          </div>
        </div>
        <ErrorBoundary level="screen">
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </Card>
    </div>
  );
}
