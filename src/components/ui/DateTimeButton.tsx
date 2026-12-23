import { formatTime } from '@/lib/formatTime';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, Clock } from 'lucide-react';

export type DateTimeMode = 'date' | 'time' | 'datetime';
export type DateTimeColor = 'primary' | 'accent' | 'neutral' | 'success' | 'warning';

interface DateTimeButtonProps {
  mode?: DateTimeMode;
  value: string;
  onChange: (value: string) => void;
  label?: string;
  'aria-label'?: string;
  minuteStep?: 1 | 15;
  color?: DateTimeColor;
  size?: 'sm' | 'md';
  min?: string;
  max?: string;
  disabled?: boolean;
  className?: string;
}

const colorClasses: Record<DateTimeColor, string> = {
  primary:
    'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]',
  accent:
    'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]',
  success:
    'border-[var(--color-success)] bg-[var(--color-success-soft)] text-[var(--color-success)]',
  warning:
    'border-[var(--color-warning)] bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
  neutral:
    'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--color-primary)]',
};

const sizeClasses: Record<'sm' | 'md', string> = {
  sm: 'h-8 px-3 text-xs rounded-[var(--radius-sm)]',
  md: 'h-9 px-3.5 text-sm rounded-[var(--radius-md)]',
};

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];


function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseParts(value: string, mode: DateTimeMode) {
  const now = new Date();
  const fallbackDate = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const fallbackTime = `${pad2(now.getHours())}:00`;

  if (mode === 'time') {
    const [hh, mm] = (value || fallbackTime).split(':');
    return {
      dateStr: fallbackDate,
      hour: Number(hh) || 0,
      minute: Number(mm) || 0,
    };
  }

  if (mode === 'date') {
    const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fallbackDate;
    return { dateStr, hour: 9, minute: 0 };
  }

  const [dPart, tPart] = (value || `${fallbackDate}T${fallbackTime}`).split('T');
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(dPart) ? dPart : fallbackDate;
  const [hh, mm] = (tPart || fallbackTime).split(':');
  return {
    dateStr,
    hour: Number(hh) || 0,
    minute: Number(mm) || 0,
  };
}

function formatDisplay(value: string, mode: DateTimeMode): string {
  if (!value) {
    // return mode === 'time' ? 'Select time' : mode === 'date' ? 'Select date' : 'Select date & time';
    return mode === 'time' ? 'Select time' : mode === 'date' ? '' : 'Select date & time';
  }
  const { dateStr, hour, minute } = parseParts(value, mode);
  if (mode === 'time') {
    const period = hour >= 12 ? 'PM' : 'AM';
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    return `${pad2(h12)}:${pad2(minute)} ${period}`;
  }

  const [y, m, d] = dateStr.split('-').map(Number);
  const monthShort = MONTHS[(m - 1 + 12) % 12]?.slice(0, 3) ?? '';
  const dateLabel = `${pad2(d)} ${monthShort} ${y}`;

  if (mode === 'date') return dateLabel;
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${dateLabel} • ${pad2(h12)}:${pad2(minute)} ${period}`;
}

export function DateTimeButton({
  mode = 'datetime',
  value,
  onChange,
  label,
  'aria-label': ariaLabel,
  minuteStep = 15,
  color = 'neutral',
  size = 'md',
  min,
  max,
  disabled = false,
  className = '',
}: DateTimeButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [headerPicker, setHeaderPicker] = useState<'days' | 'months' | 'years'>('days');
  const [coords, setCoords] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const parsed = useMemo(() => parseParts(value, mode), [value, mode]);
  const [viewYear, setViewYear] = useState(() => Number(parsed.dateStr.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(() => Number(parsed.dateStr.slice(5, 7)) - 1);

  const updatePosition = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const height = popoverRef.current?.offsetHeight ?? 290;
    const width = popoverRef.current?.offsetWidth ?? 270;
    const below = rect.bottom + 6;
    const preferredTop =
      window.innerHeight - below < height && rect.top >= height + 8
        ? rect.top - height - 6
        : below;
    const top = Math.max(8, Math.min(preferredTop, window.innerHeight - height - 8));
    const left = Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - width - 8),
    );
    setCoords({ top, left });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        !containerRef.current?.contains(target) &&
        !popoverRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, mode]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const emitDate = (dateStr: string) => {
    if (mode === 'date') {
      onChange(dateStr);
      setOpen(false);
      return;
    }
    onChange(`${dateStr}T${pad2(parsed.hour)}:${pad2(parsed.minute)}`);
  };

  const emitTime = (hour: number, minute: number) => {
    const timeStr = `${pad2(hour)}:${pad2(minute)}`;
    if (mode === 'time') {
      onChange(timeStr);
      return;
    }
    onChange(`${parsed.dateStr}T${timeStr}`);
  };

  const hours = Array.from({ length: 24 }, (_, i) => i);
  const minutes = Array.from({ length: 60 / minuteStep }, (_, index) => index * minuteStep);

  return (
    <div ref={containerRef} className={`relative inline-flex items-center gap-2 ${className}`}>
      {label &&
      <span className="typo-caption whitespace-nowrap">{label}</span>
      }

      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel && `${ariaLabel}, ${formatDisplay(value, mode)}`}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={`inline-flex flex-1 items-center gap-2 border font-medium whitespace-nowrap transition-colors focus-visible:ring-1 focus-visible:ring-[var(--color-primary)] focus-visible:outline-none ${
          disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
        } ${colorClasses[color]} ${sizeClasses[size]}`}
      >
        {mode === 'time' ? (
          <Clock className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <Calendar className="h-3.5 w-3.5 shrink-0" />
        )}
        <span>{formatDisplay(value, mode)}</span>
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              top: coords.top,
              left: coords.left,
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-default)',
              boxShadow: 'var(--shadow-md)',
            }}
            className="fixed z-[100] max-h-[calc(100dvh-16px)] max-w-[calc(100vw-16px)] overflow-y-auto rounded-[var(--radius-lg)] border p-3.5 text-[var(--text-primary)]"
          >
          <div className="flex flex-col gap-4 sm:flex-row">
            {/* Date Calendar Picker */}
            {(mode === 'date' || mode === 'datetime') && (
              <div className="w-60 space-y-3">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={prevMonth}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setHeaderPicker((p) => (p === 'months' ? 'days' : 'months'))
                      }
                      className="cursor-pointer rounded-[var(--radius-sm)] px-1.5 py-0.5 text-xs font-semibold transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--color-primary)]"
                    >
                      {MONTHS[viewMonth]}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setHeaderPicker((p) => (p === 'years' ? 'days' : 'years'))
                      }
                      className="cursor-pointer rounded-[var(--radius-sm)] px-1.5 py-0.5 text-xs font-semibold transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--color-primary)]"
                    >
                      {viewYear}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={nextMonth}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {headerPicker === 'months' && (
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {MONTHS.map((mName, idx) => (
                      <button
                        key={mName}
                        type="button"
                        onClick={() => {
                          setViewMonth(idx);
                          setHeaderPicker('days');
                        }}
                        className={`cursor-pointer rounded-[var(--radius-sm)] py-1.5 text-xs font-medium transition-colors ${
                          idx === viewMonth
                            ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]'
                            : 'text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
                        }`}
                      >
                        {mName.slice(0, 3)}
                      </button>
                    ))}
                  </div>
                )}

                {headerPicker === 'years' && (
                  <div className="grid max-h-44 grid-cols-3 gap-1.5 overflow-y-auto pt-1">
                    {Array.from(
                      { length: 21 },
                      (_, i) => new Date().getFullYear() - 10 + i,
                    ).map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => {
                          setViewYear(yr);
                          setHeaderPicker('days');
                        }}
                        className={`cursor-pointer rounded-[var(--radius-sm)] py-1.5 text-xs font-medium transition-colors ${
                          yr === viewYear
                            ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]'
                            : 'text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
                        }`}
                      >
                        {yr}
                      </button>
                    ))}
                  </div>
                )}

                {headerPicker === 'days' && (
                  <>
                    <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[var(--text-muted)]">
                      {WEEKDAYS.map((wd) => (
                        <span key={wd}>{wd}</span>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {calendarDays.map((day, idx) => {
                        if (!day) return <span key={`empty-${idx}`} />;
                        const iso = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
                        const isSelected = iso === parsed.dateStr;
                        const outOfRange =
                          (min && iso < min) || (max && iso > max);

                        return (
                          <button
                            key={iso}
                            type="button"
                            disabled={Boolean(outOfRange)}
                            onClick={() => emitDate(iso)}
                            className={`flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-xs font-medium transition-colors ${
                              outOfRange
                                ? 'cursor-not-allowed text-[var(--text-muted)] opacity-40'
                                : isSelected
                                  ? 'cursor-pointer bg-[var(--color-primary)] text-[var(--color-primary-foreground)]'
                                  : 'cursor-pointer text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Time Picker */}
            {(mode === 'time' || mode === 'datetime') && (
              <div className="w-48 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="typo-caption font-semibold uppercase">
                    Select Time
                  </span>
                  <span className="typo-mono text-xs text-[var(--color-primary)]">
                    {formatTime(`${pad2(parsed.hour)}:${pad2(parsed.minute)}`)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {/* Hours */}
                  <div className="sidebar-scroll max-h-44 space-y-1 overflow-y-auto rounded-[var(--radius-sm)] border border-[var(--border-default)] p-1">
                    {hours.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => emitTime(h, parsed.minute)}
                        className={`block w-full cursor-pointer rounded-[var(--radius-sm)] px-2 py-1 text-center text-xs font-medium ${
                          parsed.hour === h
                            ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
                        }`}
                      >
                        {formatTime(`${pad2(h)}:00`)}
                      </button>
                    ))}
                  </div>

                  {/* Minutes */}
                  <div className="sidebar-scroll max-h-44 space-y-1 overflow-y-auto rounded-[var(--radius-sm)] border border-[var(--border-default)] p-1">
                    {minutes.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => emitTime(parsed.hour, m)}
                        className={`block w-full cursor-pointer rounded-[var(--radius-sm)] px-2 py-1.5 text-center text-xs font-medium ${
                          parsed.minute === m
                            ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
                        }`}
                      >
                        :{pad2(m)}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (mode === 'datetime' && !value) emitTime(parsed.hour, parsed.minute);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className="w-full cursor-pointer rounded-[var(--radius-sm)] bg-[var(--color-primary)] py-1.5 text-xs font-semibold text-[var(--color-primary-foreground)] hover:bg-[var(--color-primary-hover)]"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>,
          document.body,
        )}
    </div>
  );
}
