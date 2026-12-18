import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button, Input, Modal } from '@/components';
import { axiosClient, normalizeApiError } from '@/lib/http/axiosClient';
import { useTenantAccess } from '@/modules/access/hooks/useTenantAccess';
import { storeHeaders, type StoreScope } from '@/modules/session/tenantApi';

const maximumDates = 31;
const dayMs = 86_400_000;

function datesInRange(from: string, to: string) {
  const start = Date.parse(from);
  const end = Date.parse(to);
  const count = (end - start) / dayMs + 1;
  if (!Number.isInteger(count) || count < 1 || count > maximumDates) return [];
  return Array.from({ length: count }, (_, index) =>
    new Date(start + index * dayMs).toISOString().slice(0, 10),
  );
}

export function BookingExportButton({ fromDate, toDate }: { fromDate: string; toDate: string }) {
  const { scope, storeId, allows } = useTenantAccess();
  const [open, setOpen] = useState(false);
  if (!storeId || !allows('read', 'Booking', 'store')) return null;

  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Download className="h-4 w-4" aria-hidden="true" />
        Export Bookings (.xlsx)
      </Button>
      {open && (
        <BookingExportForm
          key={storeId}
          scope={{ ...scope, storeId }}
          fromDate={fromDate}
          toDate={toDate}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}

function BookingExportForm({ scope, fromDate, toDate, close }: {
  scope: StoreScope;
  fromDate: string;
  toDate: string;
  close: () => void;
}) {
  const [mode, setMode] = useState<'range' | 'specific'>('range');
  const [from, setFrom] = useState(fromDate);
  const [to, setTo] = useState(toDate);
  const [selected, setSelected] = useState<string[]>(() => datesInRange(fromDate, toDate));
  const [date, setDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dates = mode === 'range' ? datesInRange(from, to) : selected;
  const canAdd = date && !selected.includes(date) && selected.length < maximumDates;

  async function download() {
    if (busy || !dates.length) return;
    setBusy(true);
    setError('');
    try {
      const response = await axiosClient.get<Blob>('/store/bookings/export', {
        headers: storeHeaders(scope),
        params: { dates: dates.join(',') },
        responseType: 'blob',
      });
      const first = dates[0];
      const last = dates.at(-1);
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'bookings-' + (first === last ? first : first + '-to-' + last) + '.xlsx';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      close();
    } catch (cause) {
      const response = (cause as { response?: { data?: unknown } }).response;
      if (response?.data instanceof Blob && response.data.type.includes('json')) {
        const body = await response.data.text().then((value) => {
          try {
            return JSON.parse(value) as { message?: string | string[] };
          } catch {
            return {};
          }
        });
        setError(Array.isArray(body.message) ? body.message.join(' ') : body.message ?? 'Export failed.');
      } else {
        setError(normalizeApiError(cause).message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={() => { if (!busy) close(); }} title="Export bookings">
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        void download();
      }}>
        <fieldset disabled={busy} className="space-y-3">
          <legend className="typo-label">Dates to export</legend>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2">
              <input type="radio" checked={mode === 'range'} onChange={() => setMode('range')} />
              Date range
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" checked={mode === 'specific'} onChange={() => setMode('specific')} />
              Specific dates
            </label>
          </div>
          {mode === 'range' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="typo-label block">
                From
                <Input type="date" required value={from} onChange={(event) => {
                  setFrom(event.target.value);
                  if (to < event.target.value) setTo(event.target.value);
                }} />
              </label>
              <label className="typo-label block">
                To
                <Input type="date" required min={from} value={to} onChange={(event) => setTo(event.target.value)} />
              </label>
            </div>
          ) : (
            <>
              <div className="flex items-end gap-2">
                <label className="typo-label block">
                  Date
                  <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
                </label>
                <Button type="button" variant="secondary" disabled={!canAdd} onClick={() => {
                  setSelected([...selected, date].sort());
                  setDate('');
                }}>Add date</Button>
              </div>
              <ul className="flex flex-wrap gap-2">
                {selected.map((day) => (
                  <li key={day}>
                    <Button type="button" variant="secondary" size="sm" aria-label={'Remove ' + day}
                      onClick={() => setSelected(selected.filter((entry) => entry !== day))}>{day} ×</Button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="typo-caption">One Excel workbook with a separate worksheet for every selected day, including days without bookings. Up to 31 dates.</p>
          {mode === 'range' && from && to && !dates.length && (
            <p role="alert" className="text-[var(--color-danger)]">Select a date range of 1 to 31 days.</p>
          )}
        </fieldset>
        {error && <p role="alert" className="text-[var(--color-danger)]">{error}</p>}
        <div className="flex justify-end">
          <Button type="submit" disabled={busy || !dates.length}>
            {busy ? 'Preparing workbook…' : 'Download Excel'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
