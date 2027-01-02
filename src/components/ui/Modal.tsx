import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button } from './Button';

const modalStack: string[] = [];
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
  trapFocus?: boolean;
  descriptionId?: string;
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
  trapFocus = false,
  descriptionId,
}: ModalProps) {
  const modalId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    if (modalStack.length === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    modalStack.push(modalId);
    const focusable = () =>
      Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => element.getClientRects().length > 0);
    if (trapFocus)
      (
        dialogRef.current?.querySelector<HTMLElement>('[data-autofocus]') ??
        dialogRef.current
      )?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (modalStack.at(-1) !== modalId) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onCloseRef.current();
      }
      if (trapFocus && e.key === 'Tab') {
        const elements = focusable();
        const first = elements[0];
        const last = elements.at(-1);
        if (!first) {
          e.preventDefault();
          dialogRef.current?.focus();
        } else if (
          !dialogRef.current?.contains(document.activeElement) ||
          (e.shiftKey && document.activeElement === first) ||
          (!e.shiftKey && document.activeElement === last)
        ) {
          e.preventDefault();
          (e.shiftKey ? last : first)?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      const index = modalStack.indexOf(modalId);
      if (index !== -1) modalStack.splice(index, 1);
      if (modalStack.length === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }
      window.removeEventListener('keydown', onKeyDown);
      if (trapFocus && previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open, modalId, trapFocus]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={modalId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className={`glass-card card-gradient relative z-10 w-full ${maxWidthClass} rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-md)]`}
      >
        {/* <div className="flex items-start justify-between border-b border-[var(--border-default)] px-5 py-4">
          <div>
            <h2 id={modalId} className="typo-h3">
              {title}
            </h2>
            {subtitle && <p className="typo-caption mt-0.5">{subtitle}</p>}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </Button>
        </div> */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-default)] px-5 py-4">
  <div className="min-w-0">
    <h2 id={modalId} className="typo-h3">{title}</h2>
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
