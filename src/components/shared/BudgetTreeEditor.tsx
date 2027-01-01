import { useState } from 'react';
import {
  ArrowRight,
  CheckCheck,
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
import { MoneyInput } from './MoneyInput';

export interface BudgetTreeEditorProps {
  flow: FlowType;
  categories: BudgetCategory[];
  summaries: CategorySummary[];
  totalPlan: Kopecks;
  totalFact: Kopecks;
  /** Показывать ли раскрываемые описания к статьям (true в Контуре 2, false в Контуре 1) */
  showItemDescriptions?: boolean;
  /** Опциональная итоговая полоса ИТОГО + БАЛАНС внизу таблицы (как в листе Финансы.xlsx) */
  netBalanceFooter?: {
    netPlan: Kopecks;
    netFact: Kopecks;
  };
  onChange: (nextCategories: BudgetCategory[]) => void;
}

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

  const isIncome = flow === 'income';
  const summaryMap = new Map<string, CategorySummary>(
    summaries.map((s) => [s.categoryId, s])
  );

  const allCollapsed = categories.length > 0 && categories.every((c) => c.collapsed);
  const hasUnfilledFacts = categories.some((c) =>
    c.items.some((it) => it.plan > 0 && it.fact === 0)
  );
  const totalDiff = totalFact - totalPlan;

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

  const handleFillEmptyFactsFromPlan = () => {
    onChange(
      categories.map((cat) => ({
        ...cat,
        items: cat.items.map((it) =>
          it.plan > 0 && it.fact === 0 ? { ...it, fact: it.plan } : it
        ),
      }))
    );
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

  return (
    <section className="space-y-2.5">
      {/* Компактная шапка секции */}
      <div className="glass-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                isIncome ? 'bg-emerald-500' : 'bg-blue-600'
              }`}
            />
            <h2 className="text-sm sm:text-base font-bold tracking-tight">
              {isIncome ? 'Доходы' : 'Расходы'}
            </h2>
            <span className="text-[11px] px-2 py-0.5 rounded-full glass-inset text-blue-700 dark:text-blue-300 font-semibold">
              {categories.length} кат.
            </span>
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

        <div className="flex flex-wrap items-center gap-1.5">
          {hasUnfilledFacts && (
            <button
              type="button"
              onClick={handleFillEmptyFactsFromPlan}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/70 hover:bg-blue-100 transition cursor-pointer"
              title="Заполнить пустые ячейки Факта значениями из Плана"
            >
              <CheckCheck size={13} />
              <span>Факт ← План</span>
            </button>
          )}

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
              {/* Заголовок категории с фиксированной шириной тега */}
              <div className="px-3 py-2 bg-blue-50/45 dark:bg-slate-800/55 border-b border-blue-100/70 dark:border-slate-800 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateCategory(cat.id, (c) => ({ ...c, collapsed: !c.collapsed }))
                    }
                    className="p-1 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-white/80 dark:hover:bg-slate-700/70 transition cursor-pointer shrink-0"
                    aria-label={cat.collapsed ? 'Развернуть категорию' : 'Свернуть категорию'}
                  >
                    {cat.collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                  </button>

                  <input
                    type="text"
                    value={cat.name}
                    onChange={(e) =>
                      updateCategory(cat.id, (c) => ({ ...c, name: e.target.value }))
                    }
                    aria-label="Название категории"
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
                      className="w-28 text-[11px] font-medium px-2 py-0.5 rounded-lg bg-white/85 dark:bg-slate-900/80 border border-blue-200/80 dark:border-slate-700 text-blue-800 dark:text-blue-300 focus:outline-none shrink-0 cursor-pointer"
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
                      className={`w-28 text-[11px] font-medium px-2 py-0.5 rounded-lg border focus:outline-none shrink-0 cursor-pointer ${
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
                </div>

                {/* Промежуточный итог категории */}
                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-x-2.5 gap-y-1 pl-7 sm:pl-0 text-[11px] tabular-nums">
                  <span className="text-slate-500 dark:text-slate-400">
                    {formatMoney(catPlan)} /{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {formatMoney(catFact)}
                    </strong>
                  </span>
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

                  {isConfirmingDelete ? (
                    <div className="inline-flex items-center gap-1">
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
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
                      title="Удалить категорию"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>

              {/* Статьи (Уровень 2) — плотная ровная сетка */}
              {!cat.collapsed && (
                <div className="divide-y divide-slate-100/90 dark:divide-slate-800/80">
                  <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_116px_116px_88px_68px] gap-2 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 bg-white/30 dark:bg-slate-900/30">
                    <div>Статья ({cat.items.length})</div>
                    <div className="text-right">План</div>
                    <div className="text-right">Факт</div>
                    <div className="text-right">Разница</div>
                    <div className="text-right">Опции</div>
                  </div>

                  {cat.items.map((item) => {
                    const itemDiff = item.fact - item.plan;
                    const hasNote = item.description.trim().length > 0;
                    const isNoteOpen = Boolean(openNotes[item.id]);
                    const canCopyPlan = item.plan > 0 && item.fact !== item.plan;

                    return (
                      <div
                        key={item.id}
                        className="px-3 py-2 sm:px-3.5 sm:py-1.5 hover:bg-blue-50/30 dark:hover:bg-slate-800/35 transition"
                      >
                        <div className="flex flex-col gap-1.5 md:grid md:grid-cols-[minmax(0,1fr)_116px_116px_88px_68px] md:items-center md:gap-2">
                          <div className="flex items-center gap-1 min-w-0">
                            <input
                              type="text"
                              value={item.name}
                              placeholder="Название статьи..."
                              onChange={(e) =>
                                updateItem(cat.id, item.id, (it) => ({
                                  ...it,
                                  name: e.target.value,
                                }))
                              }
                              className="min-w-0 flex-1 text-xs sm:text-[13px] bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 rounded-md px-1.5 py-1 focus:outline-none transition"
                            />

                            {/* Мобильные иконки */}
                            <div className="flex md:hidden items-center gap-1 shrink-0">
                              {canCopyPlan && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateItem(cat.id, item.id, (it) => ({
                                      ...it,
                                      fact: it.plan,
                                    }))
                                  }
                                  className="p-1 rounded-md text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60"
                                  title="Факт = План"
                                >
                                  <ArrowRight size={13} />
                                </button>
                              )}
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
                                onChange={(next) =>
                                  updateItem(cat.id, item.id, (it) => ({ ...it, plan: next }))
                                }
                              />
                            </div>

                            <div>
                              <span className="block md:hidden text-[10px] text-slate-400 mb-0.5 pl-1">
                                Факт (можно 1200+350)
                              </span>
                              <MoneyInput
                                compact
                                value={item.fact}
                                ariaLabel={`Факт: ${item.name}`}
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

                          {/* Десктопные действия в фиксированных слотах для идеального выравнивания */}
                          <div className="hidden md:flex items-center justify-end gap-0.5">
                            <button
                              type="button"
                              disabled={!canCopyPlan}
                              onClick={() =>
                                updateItem(cat.id, item.id, (it) => ({
                                  ...it,
                                  fact: it.plan,
                                }))
                              }
                              className={`p-1 rounded-md transition ${
                                canCopyPlan
                                  ? 'text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 cursor-pointer'
                                  : 'opacity-0 pointer-events-none'
                              }`}
                              title="Факт = План"
                            >
                              <ArrowRight size={13} />
                            </button>

                            {showItemDescriptions && (
                              <button
                                type="button"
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

      {/* Итоговая плашка ИТОГО + БАЛАНС (В накопления), как в нижней строке Excel-листа */}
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