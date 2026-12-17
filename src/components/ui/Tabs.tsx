import type { ReactNode } from 'react';

export interface TabOption<T extends string = string> {
  id: T;
  label: string;
  badge?: string | number;
}

interface TabsProps<T extends string = string> {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  rightSlot?: ReactNode;
}

export function Tabs<T extends string = string>({
  options,
  value,
  onChange,
  rightSlot,
}: TabsProps<T>) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] pb-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {options.map((tab) => {
          const active = tab.id === value;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] px-3 py-1.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted-tabs)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className="rounded-full bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)]">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {rightSlot}
    </div>
  );
}
