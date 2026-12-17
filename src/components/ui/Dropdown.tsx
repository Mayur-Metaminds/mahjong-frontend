import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface DropdownOption {
  label: string;
  value: string;
  description?: string;
  disabled?: boolean;
}

export type DropdownColor = 'neutral' | 'primary' | 'accent';

interface DropdownProps {
  options: DropdownOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  color?: DropdownColor;
  size?: 'sm' | 'md';
  searchable?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  className?: string;
  ariaLabel?: string;
  triggerIcon?: ReactNode;
  iconOnly?: boolean;
}

const colorClasses: Record<DropdownColor, string> = {
  neutral:
    'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--color-primary)]',
  primary:
    'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]',
  accent:
    'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]',
};

const sizeClasses: Record<'sm' | 'md', string> = {
  sm: 'h-8 px-2.5 text-xs rounded-[var(--radius-sm)]',
  md: 'h-9 px-3 text-sm rounded-[var(--radius-md)]',
};

export function Dropdown({
  options,
  value,
  onChange,
  placeholder = 'Select...',
  label,
  color = 'neutral',
  size = 'md',
  searchable = false,
  disabled = false,
  fullWidth = false,
  className = '',
  ariaLabel,
  triggerIcon,
  iconOnly = false,
}: DropdownProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    minWidth: number;
  }>({
    top: 0,
    left: 0,
    minWidth: 160,
  });

  const selected = useMemo(
    () => options.find((o) => o.value === value),
    [options, value],
  );

  const visibleOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.description?.toLowerCase().includes(q),
    );
  }, [options, query]);

  const updatePosition = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const estHeight = Math.min(260, options.length * 36 + (searchable ? 48 : 16));
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow < estHeight && rect.top > estHeight
        ? rect.top - estHeight - 6
        : rect.bottom + 6;
    const minWidth = Math.max(150, rect.width);
    const left = Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - minWidth - 8),
    );
    setCoords({ top, left, minWidth });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, options.length, searchable]);

  return (
    <div
      className={`inline-flex items-center gap-2 ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
    >
      {label && <span className="typo-caption whitespace-nowrap">{label}</span>}

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel ?? label ?? placeholder}
        title={iconOnly ? selected?.label ?? placeholder : undefined}
        aria-expanded={open}
        onClick={() => {
          if (disabled) return;
          setQuery('');
          setOpen((o) => !o);
        }}
        className={`inline-flex items-center justify-between gap-2 border font-medium whitespace-nowrap transition-colors focus-visible:ring-1 focus-visible:ring-[var(--color-primary)] focus-visible:outline-none ${
          fullWidth ? 'w-full' : ''
        } ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${
          colorClasses[color]
        } ${
          iconOnly
            ? `h-7 w-7 justify-center rounded-[var(--radius-sm)] border-transparent p-0 ${
                value !== 'all'
                  ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-muted)]'
              }`
            : sizeClasses[size]
        }`}
      >
        {!iconOnly && (
          <span className="truncate">{selected?.label ?? placeholder}</span>
        )}
        {triggerIcon ?? (
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        )}
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              top: coords.top,
              left: coords.left,
              minWidth: coords.minWidth,
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-default)',
              boxShadow: 'var(--shadow-md)',
            }}
            className="fixed z-[110] rounded-[var(--radius-md)] border p-1.5 text-[var(--text-primary)]"
          >
            {searchable && (
              <div className="relative mb-1.5">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--icon-muted)]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search..."
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] pr-2 pl-8 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-primary)]"
                />
              </div>
            )}

            <div className="max-h-56 space-y-0.5 overflow-y-auto">
              {visibleOptions.length === 0 ? (
                <p className="px-2.5 py-2 text-xs text-[var(--text-muted)]">
                  No options
                </p>
              ) : (
                visibleOptions.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={opt.disabled}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                        opt.disabled
                          ? 'cursor-not-allowed text-[var(--text-muted)] opacity-50'
                          : isSelected
                            ? 'cursor-pointer bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                            : 'cursor-pointer text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate">{opt.label}</p>
                        {opt.description && (
                          <p className="truncate text-[11px] font-normal text-[var(--text-muted)]">
                            {opt.description}
                          </p>
                        )}
                      </div>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
