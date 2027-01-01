import {
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react';
import type { CategorySummary } from '../../core/calculator';
import { formatMoney, formatPercent, formatSignedMoney } from '../../core/money';
import type {
  BudgetCategory,
  BudgetItem,
  ExpenseEconomicGroup,
  FlowType,
  IncomeSourceGroup,
  Kopecks,
} from '../../core/types';
import { MoneyInput, type GridMoveDirection } from './MoneyInput';

export interface BudgetTreeEditorProps {
  flow: FlowType;
  categories: BudgetCategory[];
  summaries: CategorySummary[];
  totalPlan: Kopecks;
  totalFact: Kopecks;
  /** Показывать ли раскрываемые описания к статьям (true в Контуре 2, false в Контуре 1) */
  showItemDescriptions?: boolean;
  /** Опциональная итоговая полоса ИТОГО + БАЛАНС внизу таблицы */
  netBalanceFooter?: {
    netPlan: Kopecks;
    netFact: Kopecks;
  };
  onChange: (nextCategories: BudgetCategory[]) => void;
}

const MAX_CATEGORY_NAME_LENGTH = 60;
const MAX_ITEM_NAME_LENGTH = 80;

const INCOME_GROUP_LABELS: Record<IncomeSourceGroup, string> = {
  primary: 'Основной',
  additional: 'Доп. доход',
  social: 'Соц. / вклад',
};

const EXPENSE_GROUP_LABELS: Record<ExpenseEconomicGroup, string> = {
  mandatory: 'Обязательные',
  wants: 'Желания',
  debt: 'Кредиты',
};

function createEntityId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Авто-растягиваемое текстовое поле без обрезки слов с поддержкой Excel-стрелок */
function AutoWrapTitleInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
  maxLength,
  className = '',
  gridRow,
  gridCol,
  onGridNavigate,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel: string;
  maxLength: number;
  className?: string;
  gridRow?: number;
  gridCol?: number;
  onGridNavigate?: (direction: GridMoveDirection) => void;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const syncHeight = () => {
      el.style.height = '0px';
      const nextHeight = el.scrollHeight;
      el.style.height = nextHeight > 0 ? `${nextHeight}px` : 'auto';
    };

    syncHeight();

    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, [value]);

  const handleFocus = (e: FocusEvent<HTMLTextAreaElement>) => {
    if (e.currentTarget.dataset.navFocus === 'select') {
      delete e.currentTarget.dataset.navFocus;
      e.currentTarget.select();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const len = el.value.length;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const isAllSelected = len > 0 && start === 0 && end === len;

    if (e.key === 'Enter') {
      e.preventDefault();
      if (onGridNavigate) {
        onGridNavigate(e.shiftKey ? 'up' : 'down');
      } else {
        el.blur();
      }
      return;
    }

    if (e.key === 'Escape') {
      el.blur();
      return;
    }

    if (!onGridNavigate) return;

    if (e.key === 'ArrowDown' && (len === 0 || isAllSelected || end === len)) {
      e.preventDefault();
      onGridNavigate('down');
      return;
    }

    if (e.key === 'ArrowUp' && (len === 0 || isAllSelected || start === 0)) {
      e.preventDefault();
      onGridNavigate('up');
      return;
    }

    if (e.key === 'ArrowRight' && (len === 0 || isAllSelected || (start === len && end === len))) {
      e.preventDefault();
      onGridNavigate('right');
      return;
    }

    if (e.key === 'ArrowLeft' && (len === 0 || isAllSelected || (start === 0 && end === 0))) {
      e.preventDefault();
      onGridNavigate('left');
    }
  };

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      maxLength={maxLength}
      placeholder={placeholder}
      aria-label={ariaLabel}
      data-grid-row={gridRow}
      data-grid-cell={gridCol}
      onFocus={handleFocus}
      onChange={(e) => onChange(e.target.value.replace(/[\r\n]+/g, ' '))}
      onKeyDown={handleKeyDown}
      className={`resize-none overflow-hidden leading-snug ${className}`}
    />
  );
}

export function BudgetTreeEditor({
  flow,
  categories,
  summaries,
  totalPlan,
  totalFact,
  showItemDescriptions = false,
  netBalanceFooter,
  onChange,
}: BudgetTreeEditorProps) {
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);

  const isIncome = flow === 'income';
  const summaryMap = new Map<string, CategorySummary>(
    summaries.map((s) => [s.categoryId, s])
  );

  const allCollapsed = categories.length > 0 && categories.every((c) => c.collapsed);
  const totalDiff = totalFact - totalPlan;

  const desktopRowCols = showItemDescriptions
    ? 'md:grid-cols-[minmax(0,1fr)_104px_108px_78px_52px]'
    : 'md:grid-cols-[minmax(0,1fr)_106px_110px_80px_28px]';

  const updateCategory = (catId: string, updater: (cat: BudgetCategory) => BudgetCategory) => {
    onChange(categories.map((cat) => (cat.id === catId ? updater(cat) : cat)));
  };

  const updateItem = (
    catId: string,
    itemId: string,
    updater: (item: BudgetItem) => BudgetItem
  ) => {
    updateCategory(catId, (cat) => ({
      ...cat,
      items: cat.items.map((it) => (it.id === itemId ? updater(it) : it)),
    }));
  };

  const handleToggleAll = () => {
    const nextCollapsed = !allCollapsed;
    onChange(categories.map((cat) => ({ ...cat, collapsed: nextCollapsed })));
  };

  const handleAddCategory = () => {
    const index = categories.length + 1;
    const newCat: BudgetCategory = {
      id: createEntityId(isIncome ? 'inc-cat' : 'exp-cat'),
      name: `${index}. Новая категория`,
      flow,
      ...(isIncome
        ? { incomeGroup: 'primary' as IncomeSourceGroup }
        : { expenseGroup: 'mandatory' as ExpenseEconomicGroup }),
      collapsed: false,
      items: [
        {
          id: createEntityId(isIncome ? 'inc-item' : 'exp-item'),
          name: isIncome ? 'Новый источник дохода' : 'Новая статья расхода',
          plan: 0,
          fact: 0,
          description: '',
        },
      ],
    };
    onChange([...categories, newCat]);
  };

  const handleDeleteCategory = (cat: BudgetCategory) => {
    const hasData = cat.items.some(
      (i) => i.plan > 0 || i.fact > 0 || i.description.trim() !== ''
    );
    if (hasData && confirmDeleteCatId !== cat.id) {
      setConfirmDeleteCatId(cat.id);
      return;
    }
    setConfirmDeleteCatId(null);
    onChange(categories.filter((c) => c.id !== cat.id));
  };

  const handleAddItem = (catId: string) => {
    const newItem: BudgetItem = {
      id: createEntityId(isIncome ? 'inc-item' : 'exp-item'),
      name: isIncome ? 'Новая статья дохода' : 'Новая статья расхода',
      plan: 0,
      fact: 0,
      description: '',
    };
    updateCategory(catId, (cat) => ({
      ...cat,
      collapsed: false,
      items: [...cat.items, newItem],
    }));
  };

  const handleDeleteItem = (catId: string, itemId: string) => {
    updateCategory(catId, (cat) => ({
      ...cat,
      items: cat.items.filter((it) => it.id !== itemId),
    }));
  };

  const toggleNote = (itemId: string) => {
    setOpenNotes((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  };

  const getDiffColorClass = (diff: Kopecks): string => {
    if (diff === 0) return 'text-slate-400 dark:text-slate-500';
    if (isIncome) {
      return diff > 0
        ? 'text-emerald-600 dark:text-emerald-400'
        : 'text-amber-600 dark:text-amber-400';
    }
    return diff > 0
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-emerald-600 dark:text-emerald-400';
  };

  /** Навигация стрелками и Enter между ячейками [0: Статья, 1: План, 2: Факт] */
  const handleGridNavigate = (
    currentRow: number,
    currentCol: number,
    direction: GridMoveDirection
  ) => {
    const root = sectionRef.current;
    if (!root) return;

    const targetRow =
      direction === 'down'
        ? currentRow + 1
        : direction === 'up'
          ? currentRow - 1
          : currentRow;

    const targetCol =
      direction === 'right'
        ? currentCol + 1
        : direction === 'left'
          ? currentCol - 1
          : currentCol;

    if (targetRow < 0 || targetCol < 0 || targetCol > 2) return;

    const targetEl = root.querySelector<HTMLInputElement | HTMLTextAreaElement>(
      `[data-grid-row="${targetRow}"][data-grid-cell="${targetCol}"]`
    );

    if (targetEl) {
      targetEl.dataset.navFocus = 'select';
      targetEl.focus();
    }
  };

  // Сквозной счётчик видимых строк для бесшовного перехода Enter/стрелками между категориями
  let visibleRowCursor = 0;

  return (
    <section ref={sectionRef} className="space-y-2.5 min-w-0">
      {/* Шапка секции строго в 2 ряда (одинаковая высота у Расходов и Доходов) */}
      <div className="glass-card rounded-2xl px-4 py-3 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                isIncome ? 'bg-emerald-500' : 'bg-blue-600'
              }`}
            />
            <h2 className="text-sm sm:text-base font-bold tracking-tight truncate">
              {isIncome ? 'Доходы' : 'Расходы'}
            </h2>
            <span className="text-[11px] px-2 py-0.5 rounded-full glass-inset text-blue-700 dark:text-blue-300 font-semibold shrink-0">
              {categories.length} кат.
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleAll}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium glass-inset hover:border-blue-400 transition cursor-pointer"
            >
              {allCollapsed ? <ChevronsUpDown size={13} /> : <ChevronsDownUp size={13} />}
              <span>{allCollapsed ? 'Развернуть' : 'Свернуть'}</span>
            </button>

            <button
              type="button"
              onClick={handleAddCategory}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20 transition cursor-pointer"
            >
              <Plus size={13} />
              <span>Категория</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs tabular-nums">
          <span className="text-slate-500 dark:text-slate-400">
            План:{' '}
            <strong className="text-slate-800 dark:text-slate-200">
              {formatMoney(totalPlan)}
            </strong>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            {isIncome ? 'Заработали:' : 'Реально:'}{' '}
            <strong className="text-slate-900 dark:text-white">
              {formatMoney(totalFact)}
            </strong>
          </span>
          {(totalPlan > 0 || totalFact > 0) && totalDiff !== 0 && (
            <span className={`font-semibold ${getDiffColorClass(totalDiff)}`}>
              ({formatSignedMoney(totalDiff)})
            </span>
          )}
        </div>
      </div>

      {/* Список категорий */}
      <div className="space-y-2.5">
        {categories.map((cat) => {
          const summary = summaryMap.get(cat.id);
          const catPlan = summary?.plan ?? 0;
          const catFact = summary?.fact ?? 0;
          const catDiff = summary?.diff ?? 0;
          const shareFact = summary?.shareOfTotalFactPercent ?? 0;
          const isConfirmingDelete = confirmDeleteCatId === cat.id;

          return (
            <div key={cat.id} className="glass-card rounded-2xl overflow-hidden">
              {/* Заголовок категории в 2 аккуратные строки — название никогда не сжимается цифрами */}
              <div className="px-3 py-2 bg-blue-50/45 dark:bg-slate-800/55 border-b border-blue-100/70 dark:border-slate-800 space-y-1">
                <div className="flex items-start gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateCategory(cat.id, (c) => ({ ...c, collapsed: !c.collapsed }))
                    }
                    className="p-1 mt-0.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-white/80 dark:hover:bg-slate-700/70 transition cursor-pointer shrink-0"
                    aria-label={cat.collapsed ? 'Развернуть категорию' : 'Свернуть категорию'}
                  >
                    {cat.collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                  </button>

                  <AutoWrapTitleInput
                    value={cat.name}
                    maxLength={MAX_CATEGORY_NAME_LENGTH}
                    ariaLabel="Название категории"
                    placeholder="Название категории..."
                    onChange={(name) => updateCategory(cat.id, (c) => ({ ...c, name }))}
                    className="min-w-0 flex-1 font-semibold text-xs sm:text-sm bg-transparent border border-transparent hover:border-blue-200 dark:hover:border-slate-700 focus:border-blue-500 focus:bg-white/90 dark:focus:bg-slate-900 rounded-lg px-2 py-0.5 focus:outline-none transition"
                  />

                  {isIncome ? (
                    <select
                      value={cat.incomeGroup ?? 'primary'}
                      onChange={(e) =>
                        updateCategory(cat.id, (c) => ({
                          ...c,
                          incomeGroup: e.target.value as IncomeSourceGroup,
                        }))
                      }
                      aria-label="Группа дохода"
                      className="w-28 mt-0.5 text-[11px] font-medium px-2 py-0.5 rounded-lg bg-white/85 dark:bg-slate-900/80 border border-blue-200/80 dark:border-slate-700 text-blue-800 dark:text-blue-300 focus:outline-none shrink-0 cursor-pointer"
                    >
                      {(Object.keys(INCOME_GROUP_LABELS) as IncomeSourceGroup[]).map((g) => (
                        <option key={g} value={g}>
                          {INCOME_GROUP_LABELS[g]}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={cat.expenseGroup ?? 'mandatory'}
                      onChange={(e) =>
                        updateCategory(cat.id, (c) => ({
                          ...c,
                          expenseGroup: e.target.value as ExpenseEconomicGroup,
                        }))
                      }
                      aria-label="Тип расхода"
                      className={`w-28 mt-0.5 text-[11px] font-medium px-2 py-0.5 rounded-lg border focus:outline-none shrink-0 cursor-pointer ${
                        cat.expenseGroup === 'debt'
                          ? 'bg-rose-50/90 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300'
                          : cat.expenseGroup === 'wants'
                            ? 'bg-amber-50/90 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-300'
                            : 'bg-white/85 dark:bg-slate-900/80 border-blue-200/80 dark:border-slate-700 text-blue-800 dark:text-blue-300'
                      }`}
                    >
                      {(Object.keys(EXPENSE_GROUP_LABELS) as ExpenseEconomicGroup[]).map((g) => (
                        <option key={g} value={g}>
                          {EXPENSE_GROUP_LABELS[g]}
                        </option>
                      ))}
                    </select>
                  )}

                  {isConfirmingDelete ? (
                    <div className="inline-flex items-center gap-1 mt-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat)}
                        className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-semibold cursor-pointer"
                      >
                        Удалить?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCatId(null)}
                        className="px-1.5 py-0.5 rounded text-[10px] text-slate-500 cursor-pointer"
                      >
                        Нет
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat)}
                      className="p-1 mt-0.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer shrink-0"
                      title="Удалить категорию"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>

                {/* Вторая компактная строка категории: суммы, доля и разница */}
                <div className="flex flex-wrap items-center justify-between gap-2 pl-8 pr-1 text-[11px] tabular-nums">
                  <span className="text-slate-500 dark:text-slate-400">
                    План: {formatMoney(catPlan)} • Факт:{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {formatMoney(catFact)}
                    </strong>
                  </span>

                  <div className="flex items-center gap-2">
                    {shareFact > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-blue-100/75 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 font-semibold">
                        {formatPercent(shareFact)}
                      </span>
                    )}
                    {catDiff !== 0 && (
                      <span className={`font-semibold ${getDiffColorClass(catDiff)}`}>
                        {formatSignedMoney(catDiff)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Статьи (Уровень 2) */}
              {!cat.collapsed && (
                <div className="divide-y divide-slate-100/90 dark:divide-slate-800/80">
                  <div
                    className={`hidden md:grid ${desktopRowCols} gap-2 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 bg-white/30 dark:bg-slate-900/30`}
                  >
                    <div>Статья ({cat.items.length})</div>
                    <div className="text-right">План</div>
                    <div className="text-right">Факт</div>
                    <div className="text-right">Разница</div>
                    <div />
                  </div>

                  {cat.items.map((item) => {
                    const rowIndex = visibleRowCursor;
                    visibleRowCursor += 1;

                    const itemDiff = item.fact - item.plan;
                    const hasNote = item.description.trim().length > 0;
                    const isNoteOpen = Boolean(openNotes[item.id]);

                    return (
                      <div
                        key={item.id}
                        className="px-3 py-2 sm:px-3.5 sm:py-1.5 hover:bg-blue-50/30 dark:hover:bg-slate-800/35 transition"
                      >
                        <div
                          className={`flex flex-col gap-1.5 md:grid ${desktopRowCols} md:items-center md:gap-2`}
                        >
                          <div className="flex items-start gap-1 min-w-0">
                            <AutoWrapTitleInput
                              value={item.name}
                              maxLength={MAX_ITEM_NAME_LENGTH}
                              placeholder="Название статьи..."
                              ariaLabel={`Название статьи: ${item.name}`}
                              gridRow={rowIndex}
                              gridCol={0}
                              onGridNavigate={(dir) => handleGridNavigate(rowIndex, 0, dir)}
                              onChange={(name) =>
                                updateItem(cat.id, item.id, (it) => ({
                                  ...it,
                                  name,
                                }))
                              }
                              className="min-w-0 flex-1 text-xs sm:text-[13px] bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 rounded-md px-1.5 py-1 focus:outline-none transition"
                            />

                            {/* Мобильные иконки */}
                            <div className="flex md:hidden items-center gap-1 shrink-0 mt-0.5">
                              {showItemDescriptions && (
                                <button
                                  type="button"
                                  onClick={() => toggleNote(item.id)}
                                  className={`p-1 rounded-md transition ${
                                    hasNote || isNoteOpen
                                      ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60'
                                      : 'text-slate-400'
                                  }`}
                                  title="Заметка к статье"
                                >
                                  <FileText size={13} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(cat.id, item.id)}
                                className="p-1 rounded-md text-slate-400 hover:text-rose-600"
                                title="Удалить статью"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5 md:contents">
                            <div>
                              <span className="block md:hidden text-[10px] text-slate-400 mb-0.5 pl-1">
                                План
                              </span>
                              <MoneyInput
                                compact
                                value={item.plan}
                                ariaLabel={`План: ${item.name}`}
                                gridRow={rowIndex}
                                gridCol={1}
                                onGridNavigate={(dir) => handleGridNavigate(rowIndex, 1, dir)}
                                onChange={(next) =>
                                  updateItem(cat.id, item.id, (it) => ({ ...it, plan: next }))
                                }
                              />
                            </div>

                            <div>
                              <span className="block md:hidden text-[10px] text-slate-400 mb-0.5 pl-1">
                                Факт (+ чек)
                              </span>
                              <MoneyInput
                                compact
                                enableQuickAdd
                                value={item.fact}
                                ariaLabel={`Факт: ${item.name}`}
                                gridRow={rowIndex}
                                gridCol={2}
                                onGridNavigate={(dir) => handleGridNavigate(rowIndex, 2, dir)}
                                onChange={(next) =>
                                  updateItem(cat.id, item.id, (it) => ({ ...it, fact: next }))
                                }
                              />
                            </div>
                          </div>

                          <div
                            className={`text-[11px] tabular-nums md:text-right font-medium truncate ${getDiffColorClass(
                              itemDiff
                            )} ${
                              item.plan === 0 && item.fact === 0
                                ? 'hidden md:block'
                                : 'pl-1 md:pl-0'
                            }`}
                          >
                            {item.plan === 0 && item.fact === 0
                              ? '—'
                              : formatSignedMoney(itemDiff)}
                          </div>

                          {/* Десктопные действия (без лишней стрелки Факт=План) */}
                          <div className="hidden md:flex items-center justify-end gap-0.5">
                            {showItemDescriptions && (
                              <button
                                type="button"
                                tabIndex={-1}
                                onClick={() => toggleNote(item.id)}
                                className={`p-1 rounded-md transition cursor-pointer ${
                                  hasNote || isNoteOpen
                                    ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60'
                                    : 'text-slate-400 hover:text-blue-600 hover:bg-blue-50/50 dark:hover:bg-slate-800'
                                }`}
                                title="Подробное описание статьи"
                              >
                                <FileText size={13} />
                              </button>
                            )}

                            <button
                              type="button"
                              tabIndex={-1}
                              onClick={() => handleDeleteItem(cat.id, item.id)}
                              className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
                              title="Удалить статью"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        {showItemDescriptions && hasNote && !isNoteOpen && (
                          <button
                            type="button"
                            onClick={() => toggleNote(item.id)}
                            className="mt-1 ml-1.5 text-left text-[11px] text-slate-500 dark:text-slate-400 hover:text-blue-600 line-clamp-1 cursor-pointer"
                          >
                            Заметка: {item.description}
                          </button>
                        )}

                        {showItemDescriptions && isNoteOpen && (
                          <div className="mt-1.5 pl-1.5">
                            <textarea
                              rows={2}
                              value={item.description}
                              placeholder="Расшифровка чеков, расчёт налога, показания счётчиков..."
                              onChange={(e) =>
                                updateItem(cat.id, item.id, (it) => ({
                                  ...it,
                                  description: e.target.value,
                                }))
                              }
                              className="w-full text-xs rounded-xl p-2 bg-blue-50/50 dark:bg-slate-900/80 border border-blue-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-500 resize-y"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <div className="px-3.5 py-2 bg-white/30 dark:bg-slate-900/20">
                    <button
                      type="button"
                      onClick={() => handleAddItem(cat.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>Добавить статью</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Итоговая плашка ИТОГО + БАЛАНС (В накопления) */}
      {netBalanceFooter && (
        <div className="glass-card rounded-2xl px-4 py-3 space-y-2 border-blue-200/90 dark:border-blue-800/70">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <span className="font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Итого {isIncome ? 'доходы' : 'расходы'}
            </span>
            <div className="flex items-center gap-4">
              <span className="text-slate-500">План: {formatMoney(totalPlan)}</span>
              <span className="font-bold text-sm text-slate-900 dark:text-white">
                Факт: {formatMoney(totalFact)}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <span className="font-bold uppercase tracking-wide text-blue-700 dark:text-blue-300">
              Баланс (В накопления)
            </span>
            <div className="flex items-center gap-4">
              <span className="text-slate-500">
                План: {formatSignedMoney(netBalanceFooter.netPlan)}
              </span>
              <span
                className={`font-bold text-sm ${
                  netBalanceFooter.netFact >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                Факт: {formatSignedMoney(netBalanceFooter.netFact)}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}