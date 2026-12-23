import { Plus, Split, Trash2 } from 'lucide-react';
import { Button, Dropdown, FormField, Input } from '@/components';
import type { PaymentInput, PaymentMethod } from './paymentTypes';

export interface PaymentPartDraft {
  id: string;
  method: PaymentMethod;
  amountStr: string;
  paymentRef: string;
}

export function createDefaultPaymentParts(
  method: PaymentMethod = 'Cash',
): PaymentPartDraft[] {
  return [{ id: 'part-1', method, amountStr: '', paymentRef: '' }];
}

function toMinorUnits(value: string) {
  const amount = Math.round(Number(value) * 100);
  return /^\d+(\.\d{1,2})?$/.test(value) && Number.isSafeInteger(amount)
    ? amount
    : 0;
}

export function validateAndBuildPayments(
  parts: PaymentPartDraft[],
  totalMinorUnits: number,
  allowPartial = false,
): { ok: true; data: PaymentInput } | { ok: false; error: string } {
  if (parts.length === 1 && !allowPartial) {
    const [part] = parts;
    return {
      ok: true,
      data: {
        paymentMethod: part.method,
        paymentRef: part.paymentRef.trim() || undefined,
      },
    };
  }

  const payments = parts.map(({ method, amountStr, paymentRef }) => ({
    method,
    amountMinorUnits: toMinorUnits(amountStr),
    paymentRef: paymentRef.trim() || undefined,
  }));
  if (
    !payments.length ||
    payments.some(({ amountMinorUnits }) => amountMinorUnits <= 0)
  )
    return { ok: false, error: 'Enter a positive amount for every payment' };
  const sum = payments.reduce(
    (amount, row) => amount + row.amountMinorUnits,
    0,
  );
  if (
    !Number.isSafeInteger(sum) ||
    sum > totalMinorUnits ||
    (!allowPartial && sum !== totalMinorUnits)
  )
    return {
      ok: false,
      error: allowPartial
        ? 'Payment exceeds the available balance'
        : 'Split payments must equal the total',
    };
  return {
    ok: true,
    data: { payments, ...(allowPartial && { allowPartial }) },
  };
}

interface PaymentPartsEditorProps {
  totalInr: number;
  parts: PaymentPartDraft[];
  onChange: (next: PaymentPartDraft[]) => void;
  disabled?: boolean;
  label?: string;
  allowPartial?: boolean;
}

const METHOD_OPTIONS: { label: string; value: PaymentMethod }[] = [
  { label: 'Cash', value: 'Cash' },
  { label: 'UPI', value: 'UPI' },
  { label: 'Card', value: 'Card' },
  { label: 'Net Banking', value: 'NetBanking' },
];

export function PaymentPartsEditor({
  totalInr,
  parts,
  onChange,
  disabled = false,
  label = 'Paid By',
  allowPartial = false,
}: PaymentPartsEditorProps) {
  const isSplit = parts.length > 1;
  const totalMinor = Math.round(totalInr * 100);
  const allocatedMinor = parts.reduce(
    (sum, part) => sum + toMinorUnits(part.amountStr),
    0,
  );
  const remainingMinor = totalMinor - allocatedMinor;

  const handleEnableSplit = () => {
    const first = parts[0] ?? {
      id: 'part-1',
      method: 'Cash' as PaymentMethod,
      amountStr: '',
      paymentRef: '',
    };
    const amountToSplit = allowPartial ? toMinorUnits(first.amountStr) : totalMinor;
    const halfMinor = Math.floor(amountToSplit / 2);
    const restMinor = amountToSplit - halfMinor;
    const secondMethod: PaymentMethod = first.method === 'UPI' ? 'Cash' : 'UPI';

    onChange([
      {
        ...first,
        amountStr: halfMinor > 0 ? String(halfMinor / 100) : '',
      },
      {
        id: `part-${Date.now()}`,
        method: secondMethod,
        amountStr: restMinor > 0 ? String(restMinor / 100) : '',
        paymentRef: '',
      },
    ]);
  };

  const handleAddPart = () => {
    if (parts.length >= 10) return;
    const usedMethods = new Set(parts.map((p) => p.method));
    const nextMethod =
      (['Cash', 'UPI', 'Card'] as PaymentMethod[]).find(
        (m) => !usedMethods.has(m),
      ) ?? 'UPI';
    onChange([
      ...parts,
      {
        id: `part-${Date.now()}-${parts.length + 1}`,
        method: nextMethod,
        amountStr: !allowPartial && remainingMinor > 0 ? String(remainingMinor / 100) : '',
        paymentRef: '',
      },
    ]);
  };

  const updatePart = (id: string, patch: Partial<PaymentPartDraft>) => {
    onChange(parts.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const removePart = (id: string) => {
    if (parts.length <= 1) return;
    onChange(parts.filter((p) => p.id !== id));
  };

  if (!isSplit) {
    const single = parts[0] ?? {
      id: 'part-1',
      method: 'Cash' as PaymentMethod,
      amountStr: '',
      paymentRef: '',
    };

    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="typo-label">{label}</span>
          <button
            type="button"
            disabled={disabled}
            onClick={handleEnableSplit}
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--color-primary)] hover:underline disabled:opacity-50"
          >
            <Split className="h-3.5 w-3.5" />
            Split payment
          </button>
        </div>
        <Dropdown
          fullWidth
          disabled={disabled}
          value={single.method}
          onChange={(v) =>
            updatePart(single.id, { method: v as PaymentMethod })
          }
          options={METHOD_OPTIONS}
        />
        {allowPartial && (
          <FormField label="Amount (₹)" required>
            <Input
              type="number"
              aria-label="Payment amount in rupees"
              min={0.01}
              step={0.01}
              disabled={disabled}
              value={single.amountStr}
              onChange={(e) =>
                updatePart(single.id, { amountStr: e.target.value })
              }
            />
          </FormField>
        )}
        {single.method !== 'Cash' && (
          <FormField label="UTR / Slip Reference (Optional)">
            <Input
              type="text"
              disabled={disabled}
              placeholder="e.g. UTR123456"
              maxLength={80}
              value={single.paymentRef}
              onChange={(e) =>
                updatePart(single.id, { paymentRef: e.target.value })
              }
            />
          </FormField>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)]/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="typo-label">Split Payment Breakdown</span>
        <span
          className={`typo-mono text-xs font-medium ${
            remainingMinor === 0
              ? 'text-emerald-400'
              : remainingMinor > 0
                ? 'text-amber-400'
                : 'text-rose-400'
          }`}
        >
          {remainingMinor === 0
            ? `Matched (₹${totalInr})`
            : remainingMinor > 0
              ? `Remaining: ₹${(remainingMinor / 100).toFixed(2).replace(/\.00$/, '')}`
              : `Over by ₹${(Math.abs(remainingMinor) / 100).toFixed(2).replace(/\.00$/, '')}`}
        </span>
      </div>

      <div className="space-y-2">
        {parts.map((part, idx) => (
          <div
            key={part.id}
            className="space-y-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-2.5"
          >
            <div className="flex items-center gap-2">
              <div className="w-28 shrink-0">
                <Dropdown
                  fullWidth
                  disabled={disabled}
                  value={part.method}
                  onChange={(v) =>
                    updatePart(part.id, { method: v as PaymentMethod })
                  }
                  options={METHOD_OPTIONS}
                />
              </div>
              <div className="relative flex-1">
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-[var(--text-muted)]">
                  ₹
                </span>
                <Input
                  type="text"
                  inputMode="decimal"
                  disabled={disabled}
                  placeholder={`Part ${idx + 1} amount`}
                  value={part.amountStr}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/[^0-9.]/g, '');
                    updatePart(part.id, { amountStr: cleaned });
                  }}
                  className="pl-6"
                />
              </div>
              <button
                type="button"
                disabled={disabled}
                aria-label={`Remove payment ${idx + 1}`}
                onClick={() => removePart(part.id)}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-400 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            {part.method !== 'Cash' && (
              <Input
                type="text"
                disabled={disabled}
                placeholder={`${part.method} UTR / Slip Reference (Optional)`}
                maxLength={80}
                value={part.paymentRef}
                onChange={(e) =>
                  updatePart(part.id, { paymentRef: e.target.value })
                }
              />
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between pt-0.5">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={disabled}
          onClick={handleAddPart}
        >
          <Plus className="h-3.5 w-3.5" />
          Add Payment Part
        </Button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange([parts[0]])}
          className="cursor-pointer text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          Use single payment
        </button>
      </div>
    </div>
  );
}
