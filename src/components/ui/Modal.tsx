import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button } from './Button';

let activeModalLocks = 0;
let savedBodyOverflow = '';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  headerAction?: ReactNode; // ADD THIS
  maxWidthClass?: string;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  headerAction,
  maxWidthClass = 'max-w-lg',
}: ModalProps) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    if (activeModalLocks === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    activeModalLocks += 1;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      activeModalLocks = Math.max(0, activeModalLocks - 1);
      if (activeModalLocks === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`glass-card card-gradient relative z-10 w-full ${maxWidthClass} rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-md)]`}
      >
        {/* <div className="flex items-start justify-between border-b border-[var(--border-default)] px-5 py-4">
          <div>
            <h2 className="typo-h3">{title}</h2>
            {subtitle && <p className="typo-caption mt-0.5">{subtitle}</p>}
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div> */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-default)] px-5 py-4">
  <div className="min-w-0">
    <h2 className="typo-h3">{title}</h2>
    {subtitle && <p className="typo-caption mt-0.5">{subtitle}</p>}
  </div>

  <div className="flex shrink-0 items-center gap-2">
    {headerAction}

    <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">
      <X className="h-4 w-4" />
    </Button>
  </div>
</div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-[var(--border-default)] px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
