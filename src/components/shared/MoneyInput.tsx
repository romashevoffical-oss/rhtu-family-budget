import { useEffect, useRef, useState, type ChangeEvent, type FocusEvent, type KeyboardEvent } from 'react';
import {
  formatMoney,
  formatMoneyEditable,
  isMoneyExpression,
  tryParseMoneyInput,
} from '../../core/money';
import type { Kopecks } from '../../core/types';

export type GridMoveDirection = 'up' | 'down' | 'left' | 'right';

export interface MoneyInputProps {
  value: Kopecks;
  onChange: (next: Kopecks) => void;
  placeholder?: string;
  allowNegative?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  compact?: boolean;
  /** Показывать мини-кнопку «+» для добавления недельных трат к текущей сумме */
  enableQuickAdd?: boolean;
  /** Координаты ячейки для табличной навигации стрелками и Enter */
  gridRow?: number;
  gridCol?: number;
  onGridNavigate?: (direction: GridMoveDirection) => void;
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
  enableQuickAdd = false,
  gridRow,
  gridCol,
  onGridNavigate,
}: MoneyInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pendingFocusModeRef = useRef<'select' | 'append' | null>(null);

  const displayedValue = isFocused
    ? draft
    : value === 0
      ? ''
      : formatMoney(value, { withCurrency: false });

  const parsedDraft = isFocused ? tryParseMoneyInput(draft, allowNegative) : null;
  const showExpressionPreview =
    isFocused && isMoneyExpression(draft) && parsedDraft !== null;

  useEffect(() => {
    if (!isFocused || !inputRef.current) return;
    const el = inputRef.current;

    if (pendingFocusModeRef.current === 'select') {
      el.select();
    } else if (pendingFocusModeRef.current === 'append') {
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }
    pendingFocusModeRef.current = null;
  }, [isFocused]);

  const commitDraftValue = (rawDraft: string) => {
    const trimmed = rawDraft.trim();
    if (trimmed === '') {
      if (value !== 0) onChange(0);
      return;
    }
    // Если пользователь нажал "+" и сразу Enter, отбрасываем висящий оператор в конце
    const sanitized = trimmed.replace(/[+-]+\s*$/, '');
    const parsed = tryParseMoneyInput(sanitized, allowNegative);
    if (parsed !== null && parsed !== value) {
      onChange(parsed);
    }
  };

  const handleFocus = (e: FocusEvent<HTMLInputElement>) => {
    if (e.currentTarget.dataset.navFocus === 'select') {
      delete e.currentTarget.dataset.navFocus;
      pendingFocusModeRef.current = 'select';
    }
    setIsFocused(true);
    if (pendingFocusModeRef.current !== 'append') {
      setDraft(formatMoneyEditable(value));
    }
  };

  const handleBlur = () => {
    commitDraftValue(draft);
    setIsFocused(false);
  };

  const handleStartQuickAdd = () => {
    if (disabled) return;
    const base = formatMoneyEditable(value);
    pendingFocusModeRef.current = 'append';
    setDraft(base ? `${base}+` : '');
    setIsFocused(true);
    inputRef.current?.focus();
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (!/^=?[0-9\s.,+-]*$/.test(raw)) return;

    setDraft(raw);
    const parsed = tryParseMoneyInput(raw, allowNegative);
    if (parsed !== null && parsed !== value) {
      onChange(parsed);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    const len = el.value.length;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const isAllSelected = len > 0 && start === 0 && end === len;

    // Быстрое добавление недельного чека: если ячейка выделена и нажат «+», не стираем старую сумму
    if ((e.key === '+' || (allowNegative && e.key === '-')) && isAllSelected) {
      e.preventDefault();
      const nextDraft = `${draft}${e.key}`;
      setDraft(nextDraft);
      requestAnimationFrame(() => {
        el.setSelectionRange(nextDraft.length, nextDraft.length);
      });
      return;
    }

    if (e.key === 'Escape') {
      setDraft(formatMoneyEditable(value));
      el.blur();
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      commitDraftValue(draft);
      if (onGridNavigate) {
        onGridNavigate(e.shiftKey ? 'up' : 'down');
      } else {
        el.blur();
      }
      return;
    }

    if (!onGridNavigate) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      commitDraftValue(draft);
      onGridNavigate('down');
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      commitDraftValue(draft);
      onGridNavigate('up');
      return;
    }

    if (e.key === 'ArrowLeft' && (len === 0 || isAllSelected || (start === 0 && end === 0))) {
      e.preventDefault();
      commitDraftValue(draft);
      onGridNavigate('left');
      return;
    }

    if (e.key === 'ArrowRight' && (len === 0 || isAllSelected || (start === len && end === len))) {
      e.preventDefault();
      commitDraftValue(draft);
      onGridNavigate('right');
    }
  };

  return (
    <div className={`relative group flex items-center ${className}`}>
      {showExpressionPreview && parsedDraft !== null && (
        <div className="pointer-events-none absolute -top-6 right-0 z-20 px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-semibold tabular-nums shadow-sm whitespace-nowrap">
          = {formatMoney(parsedDraft)}
        </div>
      )}

      {enableQuickAdd && !isFocused && value > 0 && !disabled && (
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => {
            e.preventDefault();
            handleStartQuickAdd();
          }}
          title="Прибавить новую трату к текущей сумме (+ чек)"
          className="opacity-0 group-hover:opacity-100 absolute left-1.5 z-10 w-4 h-4 rounded bg-blue-100 dark:bg-blue-900/85 text-blue-700 dark:text-blue-300 hover:bg-blue-600 hover:text-white flex items-center justify-center text-[11px] font-bold leading-none transition cursor-pointer select-none"
        >
          +
        </button>
      )}

      <input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        disabled={disabled}
        aria-label={ariaLabel}
        data-grid-row={gridRow}
        data-grid-cell={gridCol}
        title="Суммы можно складывать через + и − (например: 1550+340). Стрелки и Enter — переход по ячейкам"
        value={displayedValue}
        placeholder={placeholder}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        className={`w-full text-right tabular-nums rounded-lg border bg-white/90 dark:bg-slate-900/85 border-slate-200/90 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50 transition ${
          compact ? 'py-1 pl-2 pr-5 text-xs sm:text-[13px]' : 'py-1.5 pl-2.5 pr-6 text-sm'
        }`}
      />
      <span
        className={`pointer-events-none absolute text-slate-400 dark:text-slate-500 select-none ${
          compact ? 'right-1.5 text-[11px]' : 'right-2 text-xs'
        }`}
      >
        ₽
      </span>
    </div>
  );
}