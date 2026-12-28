
import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  textSize?: 'xs' | 'sm';
}

export function Select({
  options,
  value,
  onChange,
  placeholder = "Select an option",
  ariaLabel,
  disabled = false,
  className = "",
  textSize = 'sm',
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    function handleOutsideClick(event: PointerEvent) {
      if (
        rootRef.current &&
        !rootRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleOutsideClick);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
    };
  }, []);

  useEffect(() => {
    if (open) {
      const index = options.findIndex(
        (option) => option.value === value && !option.disabled,
      );

      setActiveIndex(index >= 0 ? index : 0);
    }
  }, [open, options, value]);

  const chooseOption = (option: SelectOption) => {
    if (option.disabled) return;

    onChange(option.value);
    setOpen(false);
  };

  const moveActive = (direction: number) => {
    if (!options.length) return;

    let next = activeIndex;

    for (let i = 0; i < options.length; i++) {
      next = (next + direction + options.length) % options.length;

      if (!options[next].disabled) {
        setActiveIndex(next);
        break;
      }
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();

      if (!open) {
        setOpen(true);
      } else {
        moveActive(1);
      }
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();

      if (!open) {
        setOpen(true);
      } else {
        moveActive(-1);
      }
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();

      if (!open) {
        setOpen(true);
      } else if (options[activeIndex]) {
        chooseOption(options[activeIndex]);
      }
    }
  };

  return (
    <div ref={rootRef} className={`relative w-full ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        disabled={disabled}
        onClick={() => setOpen((previous) => !previous)}
        onKeyDown={handleKeyDown}
        className={`
          flex h-9 w-full items-center justify-between gap-2
          rounded-[var(--radius-md)]
          border border-[var(--border-default)]
          bg-[var(--bg-surface)]
          px-3 ${textSize === 'xs' ? 'text-xs' : 'text-sm'} text-[var(--text-primary)]
          outline-none transition-colors
          hover:border-[var(--border-strong)]
          focus:border-[var(--color-primary)]
          focus:ring-2 focus:ring-[var(--color-primary-soft)]
          disabled:cursor-not-allowed disabled:opacity-50
        `}
      >
        <span className={selected ? "" : "text-[var(--text-muted)]"}>
          {selected?.label ?? placeholder}
        </span>

        <ChevronDown
          size={16}
          className={`shrink-0 text-[var(--icon-muted)] transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          className="
            absolute left-0 top-full z-50 mt-1.5
            max-h-60 w-full overflow-y-auto
            rounded-xl
            border border-[var(--border-default)]
            bg-[var(--bg-surface)]
            p-1.5
            shadow-[var(--shadow-md)]
            animate-in fade-in-0 zoom-in-95 duration-100
          "
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            const isActive = index === activeIndex;

            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={option.disabled}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => chooseOption(option)}
                className={`
                  flex min-h-9 w-full items-center justify-between
                  rounded-lg px-3 py-2 text-left text-sm
                  transition-colors mb-1
                  ${
                    isSelected
                      ? "bg-[var(--color-primary-soft)] text-[var(--color-primary)] font-medium"
                      : "text-[var(--text-primary)]"
                  }
                  ${
                    isActive && !isSelected
                      ? "bg-[var(--color-primary-soft)]"
                      : ""
                  }
                  ${
                    option.disabled
                      ? "cursor-not-allowed opacity-40"
                      : "cursor-pointer"
                  }
                `}
              >
                <span>{option.label}</span>

                {isSelected && (
                  <Check
                    size={15}
                    className="shrink-0 text-[var(--color-primary)]"
                  />
                )}
              </button>
            );
          })}

          {options.length === 0 && (
            <p className="px-3 py-2 text-sm text-[var(--text-muted)]">
              No options available
            </p>
          )}
        </div>
      )}
    </div>
  );
}
