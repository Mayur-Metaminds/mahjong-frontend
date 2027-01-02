import { useEffect, useRef, useState } from 'react';
import {
  customersApi,
  type Customer,
} from '@/modules/customers/api/customersApi';
import type { StoreScope } from '@/modules/session/tenantApi';
import { PhoneInput, splitPhoneValue } from './PhoneInput';

interface CustomerPhoneAutocompleteProps {
  scope: StoreScope;
  ready: boolean;
  value: string;
  selectedCustomerId?: string | null;
  selectedCustomerName?: string;
  onChange: (nextPhone: string) => void;
  onCustomerNameChange?: (name: string)=>void;
  onSelectCustomer: (customer: Customer) => void;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
}

export function CustomerPhoneAutocomplete({
  scope,
  ready,
  value,
  selectedCustomerId,
  selectedCustomerName,
  onChange,
  onCustomerNameChange,
  onSelectCustomer,
  placeholder,
  disabled = false,
  error = false,
}: CustomerPhoneAutocompleteProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);
  const [debouncedDigits, setDebouncedDigits] = useState('');
  const { nationalNumber } = splitPhoneValue(value);

  useEffect(() => {
    if (nationalNumber.length < 3) {
      setDebouncedDigits('');
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedDigits(nationalNumber);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [nationalNumber]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const canQuery =
    ready &&
    Boolean(scope.organizationId && scope.storeId) &&
    debouncedDigits.length >= 3 &&
    !selectedCustomerId;

  const query = customersApi.useCustomersQuery(
    { ...scope, page: 1, search: debouncedDigits },
    { skip: !canQuery },
  );

  const suggestions = query.currentData?.items ?? [];
  const showDropdown =
    canQuery &&
    focused &&
    !disabled &&
    !selectedCustomerId &&
    nationalNumber.length >= 3 &&
    (query.isFetching || suggestions.length > 0);

  return (
    <div
      ref={containerRef}
      className="relative"
      onFocus={() => setFocused(true)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setFocused(false);
      }}
    >

            <div className="flex w-full min-w-0 items-center gap-2">
        {/* Editable phone number */}
        <div className="min-w-0 flex-1">
          <PhoneInput
            value={value}
            onChange={onChange}
            placeholder={placeholder ?? 'Enter customer phone number'}
            disabled={disabled}
            error={error}
            displayPrefix={
    selectedCustomerId ? selectedCustomerName : undefined
  }
          />
        </div>
      </div>

      {showDropdown && (
        <div
          role="listbox"
          aria-label="Matching customers"
          className="absolute right-0 left-0 z-50 mt-1 max-h-56 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] py-1 shadow-[var(--shadow-card)]"
        >
          {query.isFetching && suggestions.length === 0 ? (
            <div className="px-3 py-2 text-xs text-[var(--text-muted)]">
              Searching customers…
            </div>
          ) : (
            // suggestions.map((item) => (
            //   <button
            //     key={item.id}
            //     type="button"
            //     role="option"
            //     aria-selected={false}
            //     onMouseDown={(e) => e.preventDefault()}
            //     onClick={() => {
            //       onSelectCustomer(item);
            //       setFocused(false);
            //     }}
            //     className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-[var(--bg-muted)]"
            //   >
            //     <span className="typo-mono font-medium text-[var(--text-primary)]">
            //       {item.phone}
            //     </span>
            //     <span className="truncate font-medium text-[var(--text-secondary)]">
            //       {item.displayName}
            //     </span>
            //   </button>
            // ))
            suggestions.map((item) => (
  <button
    key={item.id}
    type="button"
    role="option"
    aria-selected={false}
    onMouseDown={(e) => e.preventDefault()}
    onClick={() => {
      onSelectCustomer(item);
      setFocused(false);
    }}
    className="flex w-full cursor-pointer flex-col gap-0.5 px-3 py-2.5 text-left transition-colors hover:bg-[var(--bg-muted)]"
  >
    <span className="truncate text-sm font-medium text-[var(--text-primary)]">
      {item.displayName}
    </span>

    <span className="typo-mono text-xs text-[var(--text-muted)]">
      {item.phone}
    </span>
  </button>
))
          )}
        </div>
      )}
    </div>
  );
}
