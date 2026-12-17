import { useEffect, useId, useState } from 'react';
import { Input } from '@/components';
import { customersApi } from '@/modules/customers/api/customersApi';
import type { StoreScope } from '@/modules/session/tenantApi';
import type { SeatPlayerInput } from '../api/bookingsApi';

export function CoPlayerInput({
  scope,
  ready,
  seatNumber,
  hostName,
  value,
  onChange,
}: {
  scope: StoreScope;
  ready: boolean;
  seatNumber: number;
  hostName: string;
  value: SeatPlayerInput;
  onChange: (value: SeatPlayerInput) => void;
}) {
  const id = useId();
  const [search, setSearch] = useState('');
  const [focused, setFocused] = useState(false);
  const name = value.playerName ?? '';
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(name.trim()), 200);
    return () => window.clearTimeout(timer);
  }, [name]);
  const query = customersApi.useCustomersQuery(
    { ...scope, page: 1, search },
    {
      skip:
        !ready || !focused || !!value.customerProfileId || search.length < 3,
    },
  );
  const suggestions =
    search === name.trim() ? (query.currentData?.items ?? []) : [];
  return (
    <div
      className="relative space-y-1"
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setFocused(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setFocused(false);
      }}
    >
      <label htmlFor={id} className="typo-label">
        Seat {seatNumber}
      </label>
      <Input
        id={id}
        value={name}
        maxLength={120}
        placeholder={'Guest of ' + (hostName || 'Host')}
        autoComplete="off"
        onChange={(event) => {
          setFocused(true);
          onChange({ playerName: event.target.value });
        }}
        aria-describedby={id + '-help'}
      />
      <span id={id + '-help'} className="typo-caption">
        {value.customerProfileId
          ? 'Customer selected'
          : 'Search phone or name, enter a name, or leave blank for a guest.'}
      </span>
      {focused && !value.customerProfileId && suggestions.length > 0 && (
        <div className="absolute right-0 left-0 z-50 max-h-48 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] py-1 shadow-[var(--shadow-card)]">
          {suggestions.map((customer) => (
            <button
              key={customer.id}
              type="button"
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-[var(--bg-muted)]"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onChange({
                  customerProfileId: customer.id,
                  playerName: customer.displayName,
                });
                setFocused(false);
              }}
            >
              <span>{customer.displayName}</span>
              <span>{customer.phone}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
