import { useStoreFeatures } from '@/modules/session/useStoreFeatures';
import { useStorePath } from '@/modules/session/storePath';
import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UtensilsCrossed } from 'lucide-react';
import { Badge, Button, Card, ErrorBoundary, PageHeader } from '@/components';
import { FoodOrderPosModal } from '@/modules/food';
import { OVERVIEW_SUMMARY_CARDS } from '@/utils/data/dashboard/overview/summaryCards';
import { PageEntrance, SlideUpItem } from '@/components/animation/PageEntrance';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import { BillList } from '@/modules/bills/BillList';

const RevenueOccupancyChart = lazy(
  () => import('@/modules/analytics/components/RevenueOccupancyChart'),
);

export default function OverviewScreen() {
  const navigate = useNavigate();
  const path = useStorePath();
  const [foodOrderOpen, setFoodOrderOpen] = useState(false);
  const foodEnabled = useStoreFeatures().enabled('food_pos_enabled');
  const access = useTenantAccess();

  return (
    // <div className="space-y-6">
    <div className="flex h-full min-h-0 flex-col gap-4">
      <div className="shrink-0">
      <PageHeader
        title="Overview"
        subtitle="Today's parlor occupancy, bookings, revenue, and table status."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {foodEnabled && (
              <Button
                variant="secondary"
                onClick={() => setFoodOrderOpen(true)}
              >
                <UtensilsCrossed className="h-4 w-4" />
                Food Order
              </Button>
            )}
            <Button onClick={() => navigate(path('bookings'))}>+ New Booking</Button>
          </div>
        }
      />
      </div>

      <PageEntrance className="shrink-0">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {OVERVIEW_SUMMARY_CARDS.map((card, index) => (
          <SlideUpItem key={card.id} delay={0.5 + index*0.1}>
          <Card key={card.id}>
            <p className="typo-caption">{card.label}</p>
            <p className="typo-h1 mt-1">{card.value}</p>
            <div className="mt-2">
              <Badge tone={card.badgeTone}>{card.badgeText}</Badge>
            </div>
          </Card>
          </SlideUpItem>
        ))}
      </div>
      </PageEntrance>

      <PageEntrance className="flex-1 min-h-0">
        <SlideUpItem delay={0.7} className="h-full min-h-0">
      <ErrorBoundary level="widget">
        {/* <Card> */}
        <Card className="flex h-full min-h-0 flex-col">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="typo-h3">Weekly Revenue &amp; Capacity</h2>
              <p className="typo-caption">
                Lazy-loaded ApexCharts synced with Light/Dark mode
              </p>
            </div>
            <Badge
            tone="primary"
            >Live Demo Data</Badge>
          </div>
          {/* <Suspense
            fallback={
              <div className="h-[280px] animate-pulse rounded-[var(--radius-md)] bg-[var(--bg-muted)]" />
            }
          >
            <RevenueOccupancyChart />
          </Suspense> */}
          <div className="min-h-0 flex-1">
  <Suspense
    fallback={
      <div className="h-full min-h-[180px] animate-pulse rounded-[var(--radius-md)] bg-[var(--bg-muted)]" />
    }
  >
    <RevenueOccupancyChart />
  </Suspense>
</div>
        </Card>
      </ErrorBoundary>
      </SlideUpItem>
      </PageEntrance>
      {access.storeId && access.allows('read', 'Booking', 'store') && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="typo-h3">Bills</h2>
            <Link to={path('bills')} className="text-sm underline">View all bills</Link>
          </div>
          <BillList compact scope={{ ...access.scope, storeId: access.storeId }} />
        </Card>
      )}
      {foodEnabled && (
        <FoodOrderPosModal
          open={foodOrderOpen}
          onClose={() => setFoodOrderOpen(false)}
        />
      )}
    </div>
  );
}
