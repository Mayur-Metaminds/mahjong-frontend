import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { CircleHelp, TriangleAlert } from 'lucide-react';
import {
  ConfirmationContext,
  type ConfirmationOptions,
} from '@/lib/confirmation';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

type PendingConfirmation = {
  options: ConfirmationOptions;
  finish: (confirmed: boolean) => void;
};

export function ConfirmationProvider({ children }: { children: ReactNode }) {
  const messageId = useId();
  const pending = useRef<PendingConfirmation | null>(null);
  const [current, setCurrent] = useState<PendingConfirmation | null>(null);
  useEffect(() => () => pending.current?.finish(false), []);

  const request = useCallback(
    (options: ConfirmationOptions, signal: AbortSignal) =>
      new Promise<boolean>((resolve) => {
        if (signal.aborted || pending.current) {
          resolve(false);
          return;
        }
        const cancel = () => entry.finish(false);
        const entry: PendingConfirmation = {
          options,
          finish(confirmed) {
            if (pending.current !== entry) return;
            pending.current = null;
            signal.removeEventListener('abort', cancel);
            setCurrent(null);
            resolve(confirmed);
          },
        };
        pending.current = entry;
        signal.addEventListener('abort', cancel, { once: true });
        setCurrent(entry);
      }),
    [],
  );

  const Icon = current?.options.danger ? TriangleAlert : CircleHelp;
  return (
    <ConfirmationContext.Provider value={request}>
      {children}
      {current && (
        <Modal
          open
          trapFocus
          title={current.options.title}
          descriptionId={messageId}
          maxWidthClass="max-w-md"
          onClose={() => current.finish(false)}
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                data-autofocus
                onClick={() => current.finish(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant={current.options.danger ? 'danger' : 'primary'}
                onClick={() => current.finish(true)}
              >
                {current.options.confirmLabel}
              </Button>
            </>
          }
        >
          <div className="flex items-start gap-3">
            <div
              className={`rounded-[var(--radius-md)] p-2 ${
                current.options.danger
                  ? 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                  : 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <p
              id={messageId}
              className="pt-1 text-sm leading-relaxed text-[var(--text-secondary)]"
            >
              {current.options.message}
            </p>
          </div>
        </Modal>
      )}
    </ConfirmationContext.Provider>
  );
}
