import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Dropdown } from '@/components/ui/Dropdown';
import { Input } from '@/components/ui/Input';
import { EmptyState } from './EmptyState';
import { PageEntrance, SlideUpItem } from '../animation/PageEntrance';

export type DataTableBadgeTone =
  | 'primary'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  accessor?: keyof T;
  sortValue?: (row: T) => string | number;
  render?: (row: T) => ReactNode;
  badge?: {
    getLabel: (row: T) => string;
    getTone?: (row: T) => DataTableBadgeTone;
  };
  sticky?: 'left' | 'right';
  align?: 'left' | 'center' | 'right';
  className?: string;
}

// export interface DataTableFilter<T> {
//   key: string;
//   label: string;
//   options: Array<{ label: string; value: string }>;
//   predicate: (row: T, selectedValue: string) => boolean;
//   onChange?: (selectedValue: string) => void;
//   renderControl?: (
//     selectedValue: string,
//     onChange: (selectedValue: string) => void,
//   ) => ReactNode;
//   showInToolbar?: boolean;
// }
export interface DataTableFilter<T> {
  key: string;
  label: string;

  options?: Array<{
    label: string;
    value: string;
  }>;

  value?: string;
    predicate?: (row: T, selectedValue: string) => boolean;
  onChange?: (selectedValue: string) => void;

  renderControl?: (
    selectedValue: string,
    onChange: (selectedValue: string) => void,
  ) => ReactNode;

  showInToolbar?: boolean;
}

export interface DataTablePagination {
  page: number;
  pageSize?: number;
  totalPages: number;
  totalItems?: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  rowKey: (row: T) => string;
  searchPlaceholder?: string;
  searchKeys?: Array<keyof T>;
  onSearchChange?: (value: string) => void;
  searchFilter?: (row: T, query: string) => boolean;
  filters?: DataTableFilter<T>[];
  paginated?: boolean;
  pageSize?: number;
  pageSizeOptions?: number[];
  serverPagination?: DataTablePagination;
  stickyHeader?: boolean;
  maxHeightClass?: string;
  highlightRow?: (row: T) => boolean;
  rowClassName?: (row: T) => string;
  striped?: boolean;
  dense?: boolean;
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  toolbarRight?: ReactNode;
}

function getPageNumbers(
  current: number,
  total: number,
): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) pages.push('ellipsis');
  for (let p = left; p <= right; p++) {
    pages.push(p);
  }
  if (right < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

const alignClasses: Record<'left' | 'center' | 'right', string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

export function DataTable<T>({
  columns,
  data,
  rowKey,
  searchPlaceholder = 'Search...',
  searchKeys,
  onSearchChange,
  searchFilter,
  filters,
  paginated = true,
  pageSize: initialPageSize = 8,
  pageSizeOptions = [5, 8, 15, 25],
  serverPagination,
  stickyHeader = false,
  maxHeightClass = 'max-h-[540px]',
  highlightRow,
  rowClassName,
  striped = false,
  dense = false,
  onRowClick,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your filters or search query.',
  toolbarRight,
}: DataTableProps<T>) {
  const [query, setQuery] = useState('');
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>(
    {},
  );
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [_sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [jumpInput, setJumpInput] = useState('');

  const hasSearch = Boolean(onSearchChange || searchFilter || searchKeys?.length);

  // const filtered = useMemo(() => {
  //   const trimmed = query.trim().toLowerCase();

  //   const searched = !trimmed || onSearchChange
  //     ? data
  //     : data.filter((row) => {
  //         if (searchFilter) return searchFilter(row, trimmed);
  //         if (searchKeys) {
  //           return searchKeys.some((k) =>
  //             String(row[k] ?? '')
  //               .toLowerCase()
  //               .includes(trimmed),
  //           );
  //         }
  //         return true;
  //       });

  //   const afterFilters =
  //     filters && filters.length > 0
  //       ? searched.filter((row) =>
  //           filters.every((f) => {
  //             const selected = activeFilters[f.key] ?? 'all';
  //             return selected === 'all' || f.predicate(row, selected);
  //           }),
  //         )
  //       : searched;

  //   if (!sortKey) return afterFilters;
  //   const col = columns.find((c) => c.key === sortKey);
  //   if (!col?.sortValue) return afterFilters;

  //   const getVal = col.sortValue;
  //   return [...afterFilters].sort((a, b) => {
  //     const av = getVal(a);
  //     const bv = getVal(b);
  //     if (av === bv) return 0;
  //     const cmp = av > bv ? 1 : -1;
  //     return sortDir === 'asc' ? cmp : -cmp;
  //   });
  // }, [
  //   data,
  //   query,
  //   searchFilter,
  //   searchKeys,
  //   onSearchChange,
  //   filters,
  //   activeFilters,
  //   sortKey,
  //   sortDir,
  //   columns,
  // ]);

  // const filtered = useMemo(() => {
  //   const trimmed = query.trim().toLowerCase();

  //   const searched =
  //     !trimmed || onSearchChange
  //       ? data
  //       : data.filter((row) => {
  //         if (searchFilter) return searchFilter(row, trimmed);

  //         if (searchKeys) {
  //           return searchKeys.some((k) =>
  //             String(row[k] ?? '')
  //               .toLowerCase()
  //               .includes(trimmed),
  //           );
  //         }

  //         return true;
  //       });

  //   const afterFilters =
  //     filters && filters.length > 0
  //       ? searched.filter((row) =>
  //           filters.every((filter) => {
  //             if (!filter.predicate) return true;
  //             const selected =
  //               activeFilters[filter.key] ?? filter.value ?? 'all';
  //             return (
  //               selected === 'all' ||
  //               filter.predicate(row, selected)
  //             );
  //           }),
  //         )
  //       : searched;

  //   if (!sortKey) return afterFilters;

  //   const col = columns.find((c) => c.key === sortKey);
  //   if (!col?.sortValue) return afterFilters;

  //   return [...afterFilters].sort((a, b) => {
  //     const av = col.sortValue!(a);
  //     const bv = col.sortValue!(b);

  //     if (av === bv) return 0;

  //     const cmp = av > bv ? 1 : -1;
  //     return sortDir === 'asc' ? cmp : -cmp;
  //   });
  // }, [
  //   data,
  //   query,
  //   searchFilter,
  //   searchKeys,
  //   onSearchChange,
  //   filters,
  //   activeFilters,
  //   sortKey,
  //   sortDir,
  //   columns,
  // ]);
  const filtered = useMemo(() => {
  const trimmed = query.trim().toLowerCase();

  const searched =
    !trimmed || onSearchChange
      ? data
      : data.filter((row) => {
          if (searchFilter) return searchFilter(row, trimmed);

          if (searchKeys) {
            return searchKeys.some((key) =>
              String(row[key] ?? '')
                .toLowerCase()
                .includes(trimmed),
            );
          }

          return true;
        });

  if (!sortKey) return searched;

  const column = columns.find((col) => col.key === sortKey);

  if (!column?.sortValue) return searched;

  return [...searched].sort((a, b) => {
    const av = column.sortValue!(a);
    const bv = column.sortValue!(b);

    const comparison =
      typeof av === 'number' && typeof bv === 'number'
        ? av - bv
        : String(av).localeCompare(String(bv));

    return _sortDir === 'asc' ? comparison : -comparison;
  });
}, [
  data,
  query,
  onSearchChange,
  searchFilter,
  searchKeys,
  sortKey,
  _sortDir,
  columns,
]);

  const totalItems = serverPagination?.totalItems ?? filtered.length;
  const totalPages = serverPagination
    ? serverPagination.totalPages
    : Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = serverPagination
    ? serverPagination.page
    : Math.min(page, totalPages);
  const effectivePageSize = serverPagination?.pageSize ?? pageSize;

  const pagedRows = useMemo(() => {
    if (!paginated || serverPagination) return filtered;
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, paginated, serverPagination, currentPage, pageSize]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const handleSearchChange = (val: string) => {
    setQuery(val);
    setPage(1);
    onSearchChange?.(val);
  };

  // const handleFilterChange = (filterKey: string, val: string) => {
  //   setActiveFilters((prev) => ({ ...prev, [filterKey]: val }));
  //   setPage(1);
  //   filters?.find((filter) => filter.key === filterKey)?.onChange?.(val);
  // };
  // const handleFilterChange = (filterKey: string, val: string) => {
  //   const filter = filters?.find((f) => f.key === filterKey);

  //   filter?.onChange?.(val);

  //   if (serverPagination) {
  //     serverPagination.onPageChange(1);
  //   } else {
  //     setPage(1);
  //   }
  // };
  const handleFilterChange = (filterKey: string, val: string) => {
  setActiveFilters((prev) => ({
    ...prev,
    [filterKey]: val,
  }));

  const filter = filters?.find((f) => f.key === filterKey);
  filter?.onChange?.(val);

  if (serverPagination) {
    serverPagination.onPageChange(1);
  } else {
    setPage(1);
  }
};

  const goToPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages));
    if (serverPagination) {
      serverPagination.onPageChange(clamped);
    } else {
      setPage(clamped);
    }
  };

  const handleJumpSubmit = () => {
    const parsed = Number(jumpInput);
    if (!Number.isNaN(parsed) && parsed >= 1) {
      goToPage(parsed);
      setJumpInput('');
    }
  };

  const pageNumbers = getPageNumbers(currentPage, totalPages);

  const cellPad = dense ? 'px-3 py-2' : 'px-4 py-3';
  const toolbarFilters = filters?.filter(
    (filter) => filter.showInToolbar !== false,
  );
  const showToolbar =
    hasSearch || (toolbarFilters && toolbarFilters.length > 0) || toolbarRight;

  return (
    <PageEntrance>
      <SlideUpItem delay={0.7}>
        <div className="glass-card card-gradient overflow-hidden rounded-[var(--radius-lg)] border border-[var(--table-border)] bg-[var(--bg-card)] shadow-[var(--shadow-sm)]">
          {showToolbar && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--table-border)] px-4 py-3">
              <div className="flex flex-1 flex-wrap items-center gap-2.5">
                {hasSearch && (
                  <div className="relative w-full max-w-xs">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--icon-muted)]" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      placeholder={searchPlaceholder}
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] pr-3 pl-9 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--color-primary)]"
                    />
                  </div>
                )}

                {toolbarFilters?.map((f) => (
                  <Dropdown
                    key={f.key}
                    ariaLabel={f.label}
                    // value={activeFilters[f.key] ?? 'all'}
                    // value={f.value ?? 'all'}
                    value={activeFilters[f.key] ?? f.value ?? 'all'}
                    onChange={(val) => handleFilterChange(f.key, val)}
                    options={[
                      { label: `All ${f.label}`, value: 'all' },
                      ...(f.options ?? []),
                    ]}
                  />
                ))}
              </div>

              {toolbarRight}
            </div>
          )}

          {/* <div
            className={`overflow-x-auto ${stickyHeader ? `overflow-y-auto ${maxHeightClass}` : ''
              }`}
          > */}
          <div
  className={`w-full min-w-0 overflow-x-auto ${
    stickyHeader ? `overflow-y-auto ${maxHeightClass}` : ''
  }`}
>
            <table className="w-full min-w-full table-auto border-collapse text-sm">
              <thead
                className={
                  stickyHeader
                    // ? 'sticky top-0 z-20 shadow-[0_1px_0_0_var(--table-border)]'
                    ? 'sticky top-0 z-20 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--table-border)]'
                    : ''
                }
              >
                <tr className="border-b border-[var(--table-border)] bg-[var(--table-header-bg)]">
                  {columns.map((col) => {
                    const columnFilter = filters?.find(
                      (filter) => filter.key === col.key,
                    );
                    const stickyCls =
                      col.sticky === 'left'
                        ? 'sticky left-0 z-30 bg-[var(--table-header-bg)] shadow-[2px_0_6px_-2px_rgba(0,0,0,0.12)]'
                        : col.sticky === 'right'
                          ? 'sticky right-0 z-30 bg-[var(--table-header-bg)] shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.12)]'
                          : '';
                    return (
                      <th
                        key={col.key}
                        className={`${cellPad} text-xs font-semibold tracking-wide whitespace-nowrap text-[var(--text-muted)] uppercase ${alignClasses[col.align ?? 'center']} ${stickyCls} ${col.className ?? ''}`}
                      >
                        {col.sortValue && !columnFilter ? (
                          <button
                            type="button"
                            onClick={() => handleSort(col.key)}
                            className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--text-primary)]"
                          >
                            <span>{col.header}</span>
                            {/* <ArrowUpDown className="h-3 w-3" /> */}
                          </button>
                        ) : col.sortValue || columnFilter ? (
                          <div className="inline-flex items-center gap-1">
                            {col.sortValue ? (
                              <button
                                type="button"
                                onClick={() => handleSort(col.key)}
                                className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--text-primary)]"
                              >
                                {col.header}
                              </button>
                            ) : (
                              <span>{col.header}</span>
                            )}
                            {columnFilter &&
                              (columnFilter.renderControl ? (
                                columnFilter.renderControl(
                                  columnFilter.value ?? 'all',
                                  (value) =>
                                    handleFilterChange(columnFilter.key, value),
                                )
                              ) : (
                                <Dropdown
                                  ariaLabel={`Filter ${columnFilter.label}`}
                                  // value={columnFilter.value ?? 'all'}
                                  value={
  activeFilters[columnFilter.key] ??
  columnFilter.value ??
  'all'
}
                                  onChange={(value) =>
                                    handleFilterChange(columnFilter.key, value)
                                  }
                                  options={[
                                    {
                                      label: `All ${columnFilter.label}`,
                                      value: 'all',
                                    },
                                    ...(columnFilter.options ?? []),
                                  ]}
                                  triggerIcon={<ArrowUpDown className="h-3 w-3" />}
                                  iconOnly
                                  className="gap-0"
                                />
                              ))}
                          </div>
                        ) : (
                          col.header
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--table-border)] min-w-max">
                {pagedRows.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length} className="p-6">
                      <EmptyState title={emptyTitle} description={emptyDescription} />
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((row, idx) => {
                    const isHighlighted = highlightRow?.(row) ?? false;
                    const rowBg = isHighlighted
                      ? 'bg-[var(--table-row-selected)]'
                      : striped && idx % 2 === 1
                        ? 'bg-[var(--bg-muted)]/35'
                        : 'bg-[var(--bg-card)]';

                    return (
                      <tr
                        key={rowKey(row)}
                        onClick={onRowClick ? () => onRowClick(row) : undefined}
                        className={`transition-colors min-w-max overflow-x-auto hover:bg-[var(--table-row-hover)] ${rowBg} ${onRowClick ? 'cursor-pointer' : ''
                          } ${isHighlighted
                            ? 'shadow-[inset_3px_0_0_0_var(--color-primary)]'
                            : ''
                          } ${rowClassName ? rowClassName(row) : ''}`}
                      >
                        {columns.map((col) => {
                          // const stickyCellCls =
                          //   col.sticky === 'left'
                          //     ? `sticky left-0 z-10 ${isHighlighted ? 'bg-[var(--table-row-selected)]' : 'bg-[var(--bg-card)]'} shadow-[2px_0_6px_-2px_rgba(0,0,0,0.12)]`
                          //     : col.sticky === 'right'
                          //       ? `sticky right-0 z-10 ${isHighlighted ? 'bg-[var(--table-row-selected)]' : 'bg-[var(--bg-card)]'} shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.12)]`
                          //       : '';
                          const stickyCellCls =
  col.sticky === 'left'
    ? `sticky left-0 z-10 ${rowBg} shadow-[2px_0_6px_-2px_rgba(0,0,0,0.12)]`
    : col.sticky === 'right'
      ? `sticky right-0 z-10 ${rowBg} shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.12)]`
      : '';

                          let content: ReactNode;
                          if (col.render) {
                            content = col.render(row);
                          } else if (col.badge) {
                            content = (
                              <Badge tone={col.badge.getTone?.(row) ?? 'neutral'}>
                                {col.badge.getLabel(row)}
                              </Badge>
                            );
                          } else if (col.accessor) {
                            content = String(row[col.accessor] ?? '');
                          }

                          return (
                            <td
                              key={col.key}
                              className={`${cellPad} ${rowBg} text-[var(--text-primary)] ${alignClasses[col.align ?? 'center']} ${stickyCellCls} ${col.className ?? ''}`}
                            >
                              {content}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {paginated && totalItems > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--table-border)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center gap-2">
                {(!serverPagination || serverPagination.onPageSizeChange) && (
                  <Dropdown
                    size="sm"
                    ariaLabel="Rows per page"
                    value={String(
                      serverPagination ? effectivePageSize : pageSize,
                    )}
                    onChange={(val) => {
                      const next = Number(val);
                      if (serverPagination?.onPageSizeChange) {
                        serverPagination.onPageSizeChange(next);
                      } else {
                        setPageSize(next);
                        setPage(1);
                      }
                    }}
                    options={pageSizeOptions.map((n) => ({
                      label: `${n} / page`,
                      value: String(n),
                    }))}
                  />
                )}
              </div>

              <span className="font-medium">
                {(currentPage - 1) * effectivePageSize + 1}–
                {Math.min(currentPage * effectivePageSize, totalItems)} of {totalItems}
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => goToPage(currentPage - 1)}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                {pageNumbers.map((item, idx) =>
                  item === 'ellipsis' ? (
                    <span
                      key={`ellipsis-${idx}`}
                      className="px-1 text-[var(--text-muted)]"
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => goToPage(item)}
                      className={`flex h-7 min-w-[28px] cursor-pointer items-center justify-center rounded-[var(--radius-sm)] border px-2 font-medium transition-colors ${item === currentPage
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground)]'
                          : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
                        }`}
                    >
                      {item}
                    </button>
                  ),
                )}

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => goToPage(currentPage + 1)}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>

                <div className="ml-2 flex items-center gap-1.5">
                  <span className="text-[var(--text-muted)]">Go to</span>
                  <Input
                    type="number"
                    size="sm"
                    fullWidth={false}
                    min={1}
                    max={totalPages}
                    value={jumpInput}
                    onChange={(e) => setJumpInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleJumpSubmit()}
                    placeholder={String(currentPage)}
                    className="w-14 text-center"
                  />
                  <button
                    type="button"
                    onClick={handleJumpSubmit}
                    className="h-7 cursor-pointer rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 font-medium text-[var(--text-primary)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
                  >
                    Go
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </SlideUpItem>
    </PageEntrance>
  );
}
