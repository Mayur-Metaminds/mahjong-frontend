import { Check } from "lucide-react";
import type { ReactNode } from "react";

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: ReactNode;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
}

export function Checkbox({
  checked,
  onChange,
  label,
  disabled = false,
  className = "",
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
}: CheckboxProps) {
  return (
    <label
      className={`inline-flex items-center gap-2.5 text-sm ${
        disabled
          ? "cursor-not-allowed opacity-60"
          : "cursor-pointer select-none"
      } ${className}`}
    >
      <span className="relative inline-flex h-4 w-4 shrink-0 items-center justify-center">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-describedby={ariaDescribedBy}
          onChange={(event) => onChange(event.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className={`flex h-4 w-4 items-center justify-center rounded-[4px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--color-primary)]/40 ${
            checked
              ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground)]"
              : "border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--color-primary)]"
          }`}
        >
          {checked && <Check className="h-3 w-3 stroke-[3]" />}
        </span>
      </span>
      {label && <span className="text-[var(--text-primary)]">{label}</span>}
    </label>
  );
}
