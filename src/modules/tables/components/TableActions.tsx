import { BookingFlowModal } from '@/modules/bookings/components/BookingFlowModal';
import {
  bookingsApi,
  type TableShiftHold,
} from '@/modules/bookings/api/bookingsApi';
import { useState } from 'react';
import { TableBlocks } from './TableBlocks';
import type { useTablesMap } from '../hooks/useTablesMap';

export function TableActions({
  workspace,
}: {
  workspace: ReturnType<typeof useTablesMap>;
}) {
  const [hold, setHold] = useState<
    (TableShiftHold & { tableId: string }) | undefined
  >();
  const {
    action,
    availability,
    scope,
    date,
    selectedSlotId,
    closeAction,
    canReadBlocks,
    canCreateBlock,
    canRemoveBlock,
    canCreateBooking,
  } = workspace;
  if (!action) return null;
  const table = availability.find(({ id }) => id === action.tableId);
  if (action.type === 'maintenance' && action.tableId && canReadBlocks) {
    if (hold && hold.tableId === action.tableId && workspace.timeZone) {
      return (
        <HeldTableBooking
          key={hold.id}
          hold={hold}
          workspace={workspace}
          close={() => {
            setHold(undefined);
            closeAction();
          }}
        />
      );
    }
    return (
      <TableBlocks
        scope={scope}
        table={table ?? { id: action.tableId }}
        close={closeAction}
        create={canCreateBlock}
        remove={canRemoveBlock}
        initialReason={action.reason}
        onUseHold={
          canCreateBooking && workspace.timeZone
            ? (block) => setHold({ ...block, tableId: action.tableId! })
            : undefined
        }
      />
    );
  }
  if (action.type === 'booking' && table) {
    return (
      <BookingFlowModal
        key={table.id}
        open
        initialDate={date}
        initialSlot={action.slotId ?? selectedSlotId}
        preferredTable={table.id}
        initialFlow={
          table.session?.bookingMode === 'open'
            ? 'open_join'
            : action.mode === 'open'
              ? 'open_host'
              : 'private'
        }
        initialSeats={action.seats}
        initialPlayerName={action.playerName}
        initialFormat={action.format}
        initialSkillLevel={action.skillLevel}
        onClose={closeAction}
      />
    );
  }
  return null;
}

function HeldTableBooking({
  hold,
  workspace,
  close,
}: {
  hold: TableShiftHold & { tableId: string };
  workspace: ReturnType<typeof useTablesMap>;
  close: () => void;
}) {
  const { timeZone, scope } = workspace;
  const start = new Date(hold.startsAt);
  const end = new Date(hold.endsAt);
  const date = new Intl.DateTimeFormat('en-CA', { timeZone }).format(start);
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const from = clock.format(start);
  const to = clock.format(end);
  const slots = bookingsApi.useTimeSlotsQuery({ ...scope, date });
  if (!slots.currentData && !slots.isError)
    return <p role="status">Loading the held booking window…</p>;
  const slot = slots.currentData?.items.find(
    (row) =>
      row.startsAtTime.slice(0, 5) === from &&
      row.endsAtTime.slice(0, 5) === to,
  );
  return (
    <BookingFlowModal
      open
      onClose={close}
      initialDate={date}
      initialFlow="private"
      initialSlot={slot?.id}
      initialCustomTime={
        slot ? undefined : { customStartTime: from, customEndTime: to }
      }
      preferredTable={hold.tableId}
      initialTableHoldId={hold.id}
    />
  );
}
