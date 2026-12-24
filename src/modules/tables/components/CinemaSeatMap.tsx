import { formatTime } from '@/lib/formatTime';
import { Clock, Edit2 } from 'lucide-react';
import { Badge, Button, Card } from '@/components';
import {
  getSlotById,
  getTableHoldLabel,
  type ParlorTable,
  type SeatStatus,
  type TimeSlot,
} from '@/utils/data/tables/inventory/tablesInventory';
import { PageEntrance, SlideUpItem } from '@/components/animation/PageEntrance';

interface CinemaSeatMapProps {
  tables: ParlorTable[];
  slots?: TimeSlot[];
  onSelectTable: (tableId: string) => void;
  onEditTable?: (table: ParlorTable) => void;
}

const seatStyles: Record<SeatStatus, string> = {
  free: 'border-[var(--color-success)] bg-[var(--color-success-soft)] text-[var(--color-success)]',
  // booked:
  //   'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]',
  booked:
    'border-[var(--color-primary)] bg-[var(--color-danger-bg)] text-[var(--color-primary)]',
  held: 'border-[var(--color-warning)] bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
  blocked:
    'border-[var(--border-strong)] bg-[#ffd1d3] dark:bg-[#ffd1d3]/50 text-[var(--text-muted)]',
};

type VipSuite = 'jade' | 'amber' | 'sapphire' | 'ruby';

const vipTintStyles: Record<VipSuite, { border: string; gradient: string }> = {
  jade: {
    border: 'border-emerald-500/45 hover:border-emerald-600 dark:border-emerald-500/40',
    gradient: 'from-emerald-500/[0.16] dark:from-emerald-500/[0.20]',
  },
  amber: {
    border: 'border-amber-500/55 hover:border-amber-600 dark:border-amber-500/40',
    gradient: 'from-amber-500/[0.18] dark:from-amber-500/[0.22]',
  },
  sapphire: {
    border: 'border-blue-500/45 hover:border-blue-600 dark:border-blue-500/40',
    gradient: 'from-blue-500/[0.16] dark:from-blue-500/[0.20]',
  },
  ruby: {
    border: 'border-rose-500/45 hover:border-rose-600 dark:border-rose-500/40',
    gradient: 'from-rose-500/[0.16] dark:from-rose-500/[0.20]',
  },
};

function getVipSuite(table: ParlorTable): VipSuite | null {
  const text =
    `${table.areaId ?? ''} ${table.areaName ?? ''} ${table.name}`.toLowerCase();
  if (text.includes('jade')) return 'jade';
  if (text.includes('amber')) return 'amber';
  if (text.includes('sapphire')) return 'sapphire';
  if (text.includes('ruby')) return 'ruby';
  return null;
}
export function CinemaSeatMap({
  tables,
  slots,
  onSelectTable,
  onEditTable,
}: CinemaSeatMapProps) {
  return (
    <PageEntrance>
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {tables.map((table, index) => {
        const freeCount = table.seats.filter((s) => s.status === 'free').length;
        const slot =
          slots?.find(({ id }) => id === table.slotId) ??
          getSlotById(table.slotId);
        const vipSuite = getVipSuite(table);
        const isVip =
          Boolean(vipSuite) ||
          (table.isVip ??
            (table.areaId === 'vip-suite' ||
              table.name.toLowerCase().includes('vip')));
        const vipTint = vipSuite ? vipTintStyles[vipSuite] : null;
        const holdLabel = getTableHoldLabel(table);
        const blocked = !!table.customBookingTime || table.bookingType === 'maintenance';
        const tint = holdLabel
          ? 'bg-[var(--color-warning-soft)]/55'
          : vipTint && `bg-gradient-to-b ${vipTint.gradient} to-transparent`;
        return (
          <SlideUpItem key={table.id} delay={0.5 + index * 0.1}>
          <Card
            key={table.id}
            className={`cursor-pointer transition-all h-[100%] ${
              holdLabel
                ? 'ring-1 ring-[var(--color-warning)]/45'
                : isVip
                ? `bg-[var(--color-accent-soft)]/35 ${
                    vipTint?.border ??
                    'border-[var(--color-accent)]/50 hover:border-[var(--color-accent)]'
                  }`
                : 'hover:border-[var(--color-primary)]'
            }`}
          >
            {tint && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 z-0 rounded-[var(--radius-lg)] ${tint}`}
              />
            )}
            <div
              onClick={() => onSelectTable(table.id)}
              className="relative z-10 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="typo-h3 truncate">{table.name}</h3>
                    {table.format &&
                      table.format !== '-' &&
                      table.format !== '—' && (
                        <Badge tone={isVip ? 'neutral' : 'hongKong'}>
                          {table.format}
                        </Badge>
                      )}
                  </div>
                  <p className="typo-caption mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="truncate">{table.areaName}</span>
                    {slot && (
                      <>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                          <Clock className="h-3 w-3" />
                          {formatTime(slot.start)}–{formatTime(slot.end)}
                        </span>
                      </>
                    )}
                    {table.bookingRef ? ` • ${table.bookingRef}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                  <Badge tone={
                    holdLabel ? 'warning' : blocked ? 'danger' : freeCount === 0 ? 'primary' : 'success'
                  }>
                    {holdLabel ?? (blocked ? 'Blocked' : `${freeCount}/${table.seats.length} Free`)}
                  </Badge>
                  {onEditTable && (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Edit ${table.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditTable(table);
                      }}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>

              {table.customBookingTime && (
                <p className="typo-caption text-[var(--color-warning)]">
                  Blocked by Custom Booking ({table.customBookingTime})
                </p>
              )}

              {/* Cinema-style 4-seat Mahjong table visual */}
              <div className="relative mx-auto flex h-36 w-full max-w-[230px] items-center justify-center">
                {/* Center Table Surface */}
                <div
                  className={`flex h-16 w-28 items-center justify-center rounded-[var(--radius-md)] border text-xs font-medium ${
                    holdLabel
                      ? 'border-[var(--color-warning)] bg-[var(--color-warning-soft)] text-[var(--color-warning)]'
                      : isVip
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] font-semibold text-[var(--color-accent)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                  }`}
                >
                  {table.tableHolds?.length ? 'HELD' : table.bookingType === 'maintenance' ? 'MAINT' : table.name}
                </div>

                {/* North, South, West, East Seats */}
                {/* {table.seats.map((seat) => {
                  const pos =
                    seat.wind === 'North'
                      ? 'top-0 left-1/2 -translate-x-1/2'
                      : seat.wind === 'South'
                        ? 'bottom-0 left-1/2 -translate-x-1/2'
                        : seat.wind === 'West'
                          ? '-left-1 top-1/2 -translate-y-1/2'
                          : '-right-1 top-1/2 -translate-y-1/2';

                  return (
                    <div
                      key={seat.id}
                      title={`${seat.wind}: ${seat.playerName ?? seat.status}`}
                      className={`absolute ${pos} flex h-8 w-14 flex-col items-center justify-center rounded-[var(--radius-sm)] border text-[10px] font-semibold ${seatStyles[seat.status]}`}
                    >
                      <span>{seat.wind[0]}</span>
                      <span className="truncate max-w-[48px] text-[9px] font-normal">
                        {seat.playerName ?? seat.status}
                      </span>
                    </div>
                  );
                })} */}
                {table.seats.map((seat) => {
                console.log(table.name, table.seats);

  const pos =
    seat.wind === 'North'
      ? 'top-0 left-1/2 -translate-x-1/2'
      : seat.wind === 'South'
      ? 'bottom-0 left-1/2 -translate-x-1/2'
      : seat.wind === 'West'
      ? '-left-3 top-1/2 -translate-y-1/2'
      : '-right-3 top-1/2 -translate-y-1/2';

  const isBooked = seat.status === 'booked';
  const skillLabel = seat.playerSkill ?? table.skillLevel;

  return (
    <div
      key={seat.id}
      title={
        isBooked
          ? `${seat.wind}: ${seat.playerName ?? 'Booked'}${skillLabel ? ` (${skillLabel})` : ''}`
          : `${seat.wind}: ${seat.playerName ?? seat.status}`
      }
      className={`absolute ${pos} flex h-8 w-16 flex-col items-center justify-center rounded-[var(--radius-sm)] border px-1 text-[10px] font-semibold leading-tight ${seatStyles[seat.status]}`}
    >
      {isBooked ? (
        <>
          <span className="w-full truncate text-center">
            {seat.playerName ?? 'Booked'}
          </span>
          {skillLabel && (
            <span className="w-full truncate text-center text-[8px] font-normal opacity-85">
              {skillLabel}
            </span>
          )}
        </>
      ) : (
        <>
          <span>{seat.wind[0]}</span>
          <span className="max-w-[54px] truncate text-[9px] font-normal">
            {seat.playerName ?? seat.status}
          </span>
        </>
      )}
    </div>
  );
})}


              </div>

              {table.maintenanceReason && (
                <p className="typo-caption rounded-[var(--radius-sm)] bg-[var(--bg-muted)] px-2.5 py-1.5">
                  {table.maintenanceReason}
                </p>
              )}
            </div>
          </Card>
          </SlideUpItem>
        );
      })}
    </div>
    </PageEntrance>
  );
}
