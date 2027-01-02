interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: ToggleSwitchProps) {
  return (
    <label
      className={`flex items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 ${
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
      }`}
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-[var(--text-primary)]">
          {label}
        </span>
        {description && (
          <span className="typo-caption mt-0.5 block">{description}</span>
        )}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input
          type="checkbox"
          role="switch"
          aria-checked={checked}
          className="peer sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span
          aria-hidden
          className={`h-5 w-9 rounded-full transition-colors ${
            checked ? "bg-[var(--color-primary)]" : "bg-[var(--bg-muted)]"
          } peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--color-primary)]`}
        />
        <span
          aria-hidden
          className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full shadow transition-transform ${
            checked
              ? "translate-x-4 bg-[var(--color-primary-foreground)]"
              : "bg-white"
          }`}
        />
      </span>
    </label>
  );
}
