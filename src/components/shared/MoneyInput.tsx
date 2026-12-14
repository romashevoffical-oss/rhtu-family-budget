import { useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { formatMoney, formatMoneyEditable, tryParseMoneyInput } from '../../core/money';
import type { Kopecks } from '../../core/types';

export interface MoneyInputProps {
  value: Kopecks;
  onChange: (next: Kopecks) => void;
  placeholder?: string;
  allowNegative?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  compact?: boolean;
}

export function MoneyInput({
  value,
  onChange,
  placeholder = '0',
  allowNegative = false,
  disabled = false,
  ariaLabel,
  className = '',
  compact = false,
}: MoneyInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const displayedValue = isFocused
    ? draft
    : value === 0
      ? ''
      : formatMoney(value, { withCurrency: false });

  const handleFocus = () => {
    setIsFocused(true);
    setDraft(formatMoneyEditable(value));
  };

  const handleBlur = () => {
    const parsed = tryParseMoneyInput(draft, allowNegative);
    setIsFocused(false);
    if (parsed !== null && parsed !== value) {
      onChange(parsed);
    } else if (draft.trim() === '' && value !== 0) {
      onChange(0);
    }
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const allowedPattern = allowNegative ? /^-?[0-9\s.,]*$/ : /^[0-9\s.,]*$/;
    if (!allowedPattern.test(raw)) return;

    setDraft(raw);
    const parsed = tryParseMoneyInput(raw, allowNegative);
    if (parsed !== null && parsed !== value) {
      onChange(parsed);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      setDraft(formatMoneyEditable(value));
      e.currentTarget.blur();
    }
  };

  return (
    <div className={`relative flex items-center ${className}`}>
      <input
        type="text"
        inputMode="decimal"
        disabled={disabled}
        aria-label={ariaLabel}
        value={displayedValue}
        placeholder={placeholder}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        className={`w-full text-right tabular-nums rounded-lg border bg-white/85 dark:bg-slate-900/80 border-slate-200/90 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50 transition ${
          compact ? 'py-1.5 pl-2.5 pr-6 text-xs sm:text-sm' : 'py-2 pl-3 pr-7 text-sm'
        }`}
      />
      <span
        className={`pointer-events-none absolute text-slate-400 dark:text-slate-500 select-none ${
          compact ? 'right-2 text-xs' : 'right-2.5 text-xs'
        }`}
      >
        ₽
      </span>
    </div>
  );
}