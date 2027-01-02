import { useState } from "react";
import { FormField } from "@/components";
import type { JsonObject } from "../types";

interface JsonMetadataFieldProps {
  label: string;
  value: JsonObject;
  onChange: (value: JsonObject) => void;
  onValidityChange?: (valid: boolean) => void;
  disabled?: boolean;
  hint?: string;
  rows?: number;
}

function stringifyMetadata(value: JsonObject | null | undefined) {
  const entries = value ? Object.keys(value) : [];
  return entries.length ? JSON.stringify(value, null, 2) : "";
}

export function JsonMetadataField({
  label,
  value,
  onChange,
  onValidityChange,
  disabled = false,
  hint,
  rows = 4,
}: JsonMetadataFieldProps) {
  const serialized = stringifyMetadata(value);
  const [text, setText] = useState(serialized);
  const [lastSerialized, setLastSerialized] = useState(serialized);
  const [error, setError] = useState<string>();

  // Sync when the parent replaces the value (e.g. after reload), without effects.
  if (serialized !== lastSerialized) {
    setLastSerialized(serialized);
    if (stringifyMetadata(safeParse(text)) !== serialized) {
      setText(serialized);
      setError(undefined);
    }
  }

  function safeParse(input: string): JsonObject | null {
    if (!input.trim()) return {};
    try {
      const parsed: unknown = JSON.parse(input);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as JsonObject)
        : null;
    } catch {
      return null;
    }
  }

  return (
    <FormField label={label} error={error} hint={hint}>
      <textarea
        className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
        rows={rows}
        value={text}
        disabled={disabled}
        placeholder='{ "footer": "Thanks for visiting" }'
        spellCheck={false}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          const parsed = safeParse(next);
          if (parsed === null) {
            setError("Enter a valid JSON object.");
            onValidityChange?.(false);
            return;
          }
          setError(undefined);
          onValidityChange?.(true);
          setLastSerialized(stringifyMetadata(parsed));
          onChange(parsed);
        }}
      />
    </FormField>
  );
}
