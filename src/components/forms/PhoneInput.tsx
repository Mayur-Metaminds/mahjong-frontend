import { useState } from 'react';
import type { InputSize } from '../ui/Input';

interface PhoneInputProps {
  value: string;
  onChange: (e164: string) => void;
  defaultCountryCode?: string;
  placeholder?: string;
  size?: InputSize;
  disabled?: boolean;
  error?: boolean;
  id?: string;
  displayPrefix?: string;
}

const sizeClasses: Record<InputSize, string> = {
  sm: 'h-8 text-xs rounded-[var(--radius-sm)]',
  md: 'h-9 text-sm rounded-[var(--radius-md)]',
  lg: 'h-10 text-sm rounded-[var(--radius-md)]',
};

export function splitPhoneValue(
  value: string,
  defaultCode = '+91',
): { countryCode: string; nationalNumber: string } {
  const trimmed = value.trim();
  if (!trimmed) return { countryCode: defaultCode, nationalNumber: '' };
  if (trimmed.startsWith(defaultCode)) {
    return {
      countryCode: defaultCode,
      nationalNumber: trimmed
        .slice(defaultCode.length)
        .replace(/\D/g, '')
        .slice(0, 10),
    };
  }
  if (trimmed.startsWith('+')) {
    const digits = trimmed.slice(1).replace(/\D/g, '');
    if (digits.length > 10) {
      return {
        countryCode: `+${digits.slice(0, digits.length - 10)}`,
        nationalNumber: digits.slice(-10),
      };
    }
    const code = digits.slice(0, 4);
    return {
      countryCode: code ? `+${code}` : defaultCode,
      nationalNumber: '',
    };
  }
  return {
    countryCode: defaultCode,
    nationalNumber: trimmed.replace(/\D/g, '').slice(0, 10),
  };
}

export function isValidTenDigitPhone(value: string): boolean {
  const { countryCode, nationalNumber } = splitPhoneValue(value);
  return /^\+[1-9]\d{0,3}$/.test(countryCode) && /^\d{10}$/.test(nationalNumber);
}

export function PhoneInput({
  value,
  onChange,
  defaultCountryCode = '+91',
  placeholder = '10-digit mobile',
  size = 'md',
  disabled = false,
  error = false,
  id,
  displayPrefix,
}: PhoneInputProps) {
  const [countryCode, setCountryCode] = useState(() =>
    splitPhoneValue(value, defaultCountryCode).countryCode,
  );

  const parsed = splitPhoneValue(value, countryCode);
  const displayCode =
    value && !value.startsWith(countryCode) ? parsed.countryCode : countryCode;
  const nationalNumber =
    value && value.startsWith(displayCode)
      ? value.slice(displayCode.length).replace(/\D/g, '').slice(0, 10)
      : parsed.nationalNumber;

  const handleCodeChange = (raw: string) => {
    const clean = raw.replace(/[^\d]/g, '').slice(0, 4);
    const nextCode = `+${clean}`;
    setCountryCode(nextCode);
    onChange(nationalNumber ? `${nextCode}${nationalNumber}` : '');
  };

  const handleDigitsChange = (raw: string) => {
    const cleanDigits = raw.replace(/\D/g, '').slice(0, 10);
    onChange(cleanDigits ? `${displayCode}${cleanDigits}` : '');
  };

  return (
    <div
      className={`flex w-full min-w-0 items-center overflow-hidden border transition-colors ${sizeClasses[size]} ${
        error
          ? 'border-[var(--color-danger)] bg-[var(--bg-surface)] focus-within:border-[var(--color-danger)]'
          : 'border-[var(--border-default)] bg-[var(--bg-surface)] focus-within:border-[var(--color-primary)]'
      } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
    >
      <input
        type="text"
        aria-label="Country code"
        disabled={disabled}
        value={displayCode}
        onChange={(e) => handleCodeChange(e.target.value)}
        maxLength={5}
        className="h-full w-10 shrink-0 border-r border-[var(--border-default)] bg-[var(--bg-muted)]/60 px-1.5 text-center typo-mono text-[var(--text-primary)] outline-none"
      />
      <input
  id={id}
  type="tel"
  inputMode="numeric"
  disabled={disabled}
  placeholder={placeholder}
  value={nationalNumber}
  onChange={(e) => handleDigitsChange(e.target.value)}
  maxLength={10}
  className="h-full min-w-0 flex-1 bg-transparent px-2 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
/>
      {displayPrefix && (
  <span className="max-w-[35%] shrink-0 truncate border-l border-[var(--border-default)] px-2 text-sm font-medium text-[var(--text-primary)]">
    {displayPrefix}
  </span>
)}

    </div>
  );
}
