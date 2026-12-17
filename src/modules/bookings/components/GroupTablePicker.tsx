import { Check, Circle, Table2 } from 'lucide-react';
import type { GroupTable } from '../groupBooking';

export function GroupTablePicker({
  tables,
  selected,
  canAdd,
  slotTime,
  onToggle,
}: {
  tables: GroupTable[];
  selected: GroupTable[];
  canAdd: boolean;
  slotTime: string;
  onToggle: (id: string) => void;
}) {
  if (!tables.length)
    return (
      <p className="typo-caption">
        No empty or matching open tables for this slot.
      </p>
    );

  return (
    <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto p-1 sm:grid-cols-3">
      {tables.map(({ table, bookingMode }) => {
        const chosen = selected.find((row) => row.table.id === table.id);
        const free = table.seats.filter(
          ({ status }) => status === 'free',
        ).length;
        return (
          <button
            key={table.id}
            type="button"
            aria-pressed={!!chosen}
            disabled={!chosen && !canAdd}
            onClick={() => onToggle(table.id)}
            className={`rounded-[var(--radius-md)] border p-2.5 text-left focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] disabled:opacity-50 ${chosen ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]' : 'border-[var(--border-default)] bg-[var(--bg-surface)]'}`}
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              <Table2 size={15} aria-hidden="true" /> {table.name}
              {chosen && (
                <Check className="ml-auto" size={15} aria-hidden="true" />
              )}
            </span>
            <span className="typo-caption block">
              {slotTime} ·{' '}
              {bookingMode === 'private'
                ? 'Full-table price'
                : table.session
                  ? 'Open host'
                  : 'Empty'}
            </span>
            <span className="flex gap-1 py-1.5" aria-hidden="true">
              {table.seats.map(({ position, status }) => (
                <Circle
                  key={position}
                  size={12}
                  className={
                    chosen?.seats.includes(position)
                      ? 'fill-current text-[var(--color-primary)]'
                      : status === 'free'
                        ? 'text-[var(--color-success)]'
                        : 'fill-current text-[var(--text-muted)]'
                  }
                />
              ))}
            </span>
            <span className="typo-caption block">
              {free}/{table.seats.length} free
              {chosen ? ` · ${chosen.seats.length} assigned` : ''}
              {bookingMode === 'private'
                ? ` · Reserves all ${table.seats.length}`
                : ''}
            </span>
          </button>
        );
      })}
    </div>
  );
}
