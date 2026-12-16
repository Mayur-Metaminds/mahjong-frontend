import {
  Button,
  DataTable,
  PageSkeleton,
  type DataTableColumn,
} from '@/components';
import type { Page } from '@/lib/http/baseApi';

interface PlatformTableProps<Row extends { id: string }> {
  columns: DataTableColumn<Row>[];
  query: {
    currentData?: Page<Row>;
    isError: boolean;
    isFetching: boolean;
    refetch: () => unknown;
  };
  page: number;
  setPage: (page: number) => void;
  emptyTitle?: string;
}

export function PlatformDataTable<Row extends { id: string }>({
  columns,
  query,
  page,
  setPage,
  emptyTitle,
}: PlatformTableProps<Row>) {
  if (query.isError) {
    return (
      <div role="alert" className="space-y-2">
        <p>Could not load records.</p>
        <Button onClick={() => void query.refetch()}>Retry</Button>
      </div>
    );
  }
  if (!query.currentData && query.isFetching) return <PageSkeleton />;
  const data = query.currentData;
  return (
    <DataTable
      columns={columns}
      data={data?.items ?? []}
      rowKey={(item) => item.id}
      emptyTitle={emptyTitle}
      emptyDescription="No records match this view."
      serverPagination={
        data
          ? {
              page,
              totalPages: data.meta.totalPages,
              totalItems: data.meta.total,
              onPageChange: setPage,
            }
          : undefined
      }
    />
  );
}
