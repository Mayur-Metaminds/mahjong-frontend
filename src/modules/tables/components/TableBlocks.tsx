import { useConfirmation } from '@/lib/confirmation';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button, DateTimeButton, FormField, Input, Modal } from '@/components';
import { baseApi, type Page } from '@/lib/http/baseApi';
import { storeHeaders, type StoreScope } from '@/modules/session/tenantApi';

interface Block {
  id: string;
  startsAt: string;
  endsAt: string;
  reason: string;
}
const blockPath = (tableId: string) => `/store/tables/${tableId}/blocks`;
const tableBlocks = baseApi.injectEndpoints({
  endpoints: (build) => ({
    blocks: build.query<
      Page<Block>,
      StoreScope & { tableId: string; page: number }
    >({
      query: ({ tableId, page, ...scope }) => ({
        url: blockPath(tableId),
        headers: storeHeaders(scope),
        params: { page },
      }),
      providesTags: (_, __, scope) => [{ type: 'Tables', id: scope.tableId }],
    }),
    changeBlock: build.mutation<
      unknown,
      { scope: StoreScope; tableId: string; blockId?: string; data?: object }
    >({
      query: ({ scope, tableId, blockId, data }) => ({
        url: blockPath(tableId) + (blockId ? `/${blockId}` : ''),
        method: blockId ? 'DELETE' : 'POST',
        data,
        headers: storeHeaders(scope),
      }),
      invalidatesTags: (_, __, { scope, tableId }) => [
        { type: 'Tables', id: tableId },
        { type: 'Availability', id: scope.storeId },
      ],
    }),
  }),
});

export function TableBlocks({
  scope,
  table,
  close,
  create,
  remove,
  initialReason,
}: {
  scope: StoreScope;
  table: { id: string; name?: string };
  close: () => void;
  create: boolean;
  remove: boolean;
  initialReason?: string;
}) {
  const confirm = useConfirmation();
  const [page, setPage] = useState(1);
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const query = tableBlocks.useBlocksQuery({
    ...scope,
    tableId: table.id,
    page,
  });
  const [change, pending] = tableBlocks.useChangeBlockMutation();
  const report = (error: { message?: string }) =>
    toast.error(error.message ?? 'Maintenance update failed');
  const data = query.currentData;
  return (
    <Modal
      open
      onClose={close}
      title={`Maintenance · ${table.name ?? table.id}`}
    >
      <div className="space-y-3">
        {query.isError && (
          <Button onClick={() => void query.refetch()}>
            Retry maintenance list
          </Button>
        )}
        {query.isLoading && <p role="status">Loading maintenance blocks…</p>}
        {data?.items.length === 0 && <p>No maintenance blocks.</p>}
        {data?.items.map((block) => (
          <div
            className="flex items-center justify-between gap-2"
            key={block.id}
          >
            <div>
              <p>{block.reason}</p>
              <p className="typo-caption">
                {new Date(block.startsAt).toLocaleString()} –{' '}
                {new Date(block.endsAt).toLocaleString()}
              </p>
            </div>
            {remove && (
              <Button
                size="sm"
                variant="secondary"
                disabled={pending.isLoading}
                onClick={async () => {
                  if (
                    await confirm({
                      title: 'Remove maintenance block',
                      message: `Remove the maintenance block "${block.reason}"?`,
                      confirmLabel: 'Remove block',
                      danger: true,
                    })
                  )
                    void change({ scope, tableId: table.id, blockId: block.id })
                      .unwrap()
                      .catch(report);
                }}
              >
                Remove
              </Button>
            )}
          </div>
        ))}
        {data && data.meta.totalPages > 1 && (
          <div className="flex gap-2">
            <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <Button
              disabled={page >= data.meta.totalPages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        )}
        {create && (
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (pending.isLoading) return;
              const data = new FormData(event.currentTarget);
              if (!startsAt || !endsAt) {
                toast.error('Select a start and end date and time');
                return;
              }
              const start = new Date(startsAt);
              const end = new Date(endsAt);
              if (!(end > start)) {
                toast.error('End must be after start');
                return;
              }
              void change({
                scope,
                tableId: table.id,
                data: {
                  startsAt: start.toISOString(),
                  endsAt: end.toISOString(),
                  reason: String(data.get('reason')).trim(),
                },
              })
                .unwrap()
                .then(() => {
                  toast.success('Maintenance block created');
                  close();
                })
                .catch(report);
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Start (local time)" required>
                <DateTimeButton
                  mode="datetime"
                  aria-label="Start (local time)"
                  value={startsAt}
                  onChange={setStartsAt}
                  minuteStep={1}
                  disabled={pending.isLoading}
                  className="w-full"
                />
              </FormField>
              <FormField label="End (local time)" required>
                <DateTimeButton
                  mode="datetime"
                  aria-label="End (local time)"
                  value={endsAt}
                  onChange={setEndsAt}
                  minuteStep={1}
                  disabled={pending.isLoading}
                  className="w-full"
                />
              </FormField>
            </div>
            <FormField label="Reason" required>
              <Input
                name="reason"
                required
                maxLength={200}
                defaultValue={initialReason}
              />
            </FormField>
            <Button type="submit" disabled={pending.isLoading}>
              Block table
            </Button>
          </form>
        )}
      </div>
    </Modal>
  );
}
