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
  onChange: (nextCategories: BudgetCategory[]) => void;
}

const INCOME_GROUP_LABELS: Record<IncomeSourceGroup, string> = {
  primary: 'Основной',
  additional: 'Доп. заработок',
  social: 'Соц. / пассивный',
};

const EXPENSE_GROUP_LABELS: Record<ExpenseEconomicGroup, string> = {
  mandatory: 'Обязательные',
  wants: 'Желания',
  debt: 'Кредиты и долги',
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
    const hasData = cat.items.some((i) => i.plan > 0 || i.fact > 0 || i.description.trim() !== '');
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
    <section className="space-y-3.5">
      {/* Шапка блока Доходов / Расходов */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                isIncome ? 'bg-emerald-500' : 'bg-blue-600'
              }`}
            />
            <h2 className="text-base sm:text-lg font-bold tracking-tight">
              {isIncome ? 'Доходы бюджета' : 'Расходы бюджета'}
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100/80 dark:bg-slate-800 text-blue-800 dark:text-blue-300 font-medium">
              {categories.length} кат.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm tabular-nums">
            <span className="text-slate-500 dark:text-slate-400">
              План: <strong className="text-slate-800 dark:text-slate-200">{formatMoney(totalPlan)}</strong>
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              Факт: <strong className="text-slate-900 dark:text-white">{formatMoney(totalFact)}</strong>
            </span>
            {(totalPlan > 0 || totalFact > 0) && (
              <span className={`font-semibold ${getDiffColorClass(totalDiff)}`}>
                Откл.: {formatSignedMoney(totalDiff)}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasUnfilledFacts && (
            <button
              type="button"
              onClick={handleFillEmptyFactsFromPlan}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/70 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition cursor-pointer"
              title="Скопировать плановые суммы в пустые ячейки колонки Факт"
            >
              <CheckCheck size={14} />
              <span>Факт ← План</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white/70 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 hover:border-blue-400 transition cursor-pointer"
          >
            {allCollapsed ? <ChevronsUpDown size={14} /> : <ChevronsDownUp size={14} />}
            <span>{allCollapsed ? 'Развернуть' : 'Свернуть'}</span>
          </button>

          <button
            type="button"
            onClick={handleAddCategory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20 transition cursor-pointer"
          >
            <Plus size={14} />
            <span>Категория</span>
          </button>
        </div>
      </div>

      {/* Дерево категорий (Уровень 1) */}
      <div className="space-y-3">
        {categories.map((cat) => {
          const summary = summaryMap.get(cat.id);
          const catPlan = summary?.plan ?? 0;
          const catFact = summary?.fact ?? 0;
          const catDiff = summary?.diff ?? 0;
          const shareFact = summary?.shareOfTotalFactPercent ?? 0;
          const isConfirmingDelete = confirmDeleteCatId === cat.id;

          return (
            <div key={cat.id} className="glass-panel rounded-2xl overflow-hidden">
              {/* Заголовок категории */}
              <div className="p-3 sm:px-4 sm:py-3 bg-blue-50/45 dark:bg-slate-800/50 border-b border-blue-100/70 dark:border-slate-800 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateCategory(cat.id, (c) => ({ ...c, collapsed: !c.collapsed }))
                    }
                    className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-white/80 dark:hover:bg-slate-700/70 transition cursor-pointer shrink-0"
                    aria-label={cat.collapsed ? 'Развернуть категорию' : 'Свернуть категорию'}
                  >
                    {cat.collapsed ? <ChevronRight size={17} /> : <ChevronDown size={17} />}
                  </button>

                  <input
                    type="text"
                    value={cat.name}
                    onChange={(e) =>
                      updateCategory(cat.id, (c) => ({ ...c, name: e.target.value }))
                    }
                    aria-label="Название категории"
                    className="min-w-0 flex-1 font-semibold text-sm sm:text-base bg-transparent border border-transparent hover:border-blue-200 dark:hover:border-slate-700 focus:border-blue-500 focus:bg-white/90 dark:focus:bg-slate-900 rounded-lg px-2 py-1 focus:outline-none transition"
                  />

                  {/* Селектор экономической группы */}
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
                      className="text-[11px] font-medium px-2 py-1 rounded-lg bg-white/85 dark:bg-slate-900/80 border border-blue-200/80 dark:border-slate-700 text-blue-800 dark:text-blue-300 focus:outline-none focus:border-blue-500 shrink-0 cursor-pointer"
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
                      aria-label="Экономический тип расхода"
                      className={`text-[11px] font-medium px-2 py-1 rounded-lg border focus:outline-none shrink-0 cursor-pointer ${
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

                {/* Итоги категории + кнопка удаления */}
                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-x-3 gap-y-1 pl-8 lg:pl-0 text-xs tabular-nums">
                  <span className="text-slate-500 dark:text-slate-400">
                    План: <strong className="text-slate-700 dark:text-slate-200">{formatMoney(catPlan)}</strong>
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Факт: <strong className="text-slate-900 dark:text-white">{formatMoney(catFact)}</strong>
                  </span>
                  {shareFact > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-blue-100/75 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 font-medium">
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
                        className="px-2 py-1 rounded-md bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700 cursor-pointer"
                      >
                        Удалить?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCatId(null)}
                        className="px-1.5 py-1 rounded-md text-[11px] text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        Отмена
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
                      title="Удалить категорию"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              {/* Статьи внутри категории (Уровень 2) */}
              {!cat.collapsed && (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {/* Заголовки колонок на ПК */}
                  <div className="hidden md:grid md:grid-cols-[1fr_144px_144px_112px_76px] gap-2.5 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 bg-white/30 dark:bg-slate-900/30">
                    <div>Статья ({cat.items.length})</div>
                    <div className="text-right">План</div>
                    <div className="text-right">Факт</div>
                    <div className="text-right">Отклонение</div>
                    <div className="text-right">Действия</div>
                  </div>

                  {cat.items.map((item) => {
                    const itemDiff = item.fact - item.plan;
                    const hasNote = item.description.trim().length > 0;
                    const isNoteOpen = Boolean(openNotes[item.id]);

                    return (
                      <div
                        key={item.id}
                        className="p-3 sm:px-4 sm:py-2.5 hover:bg-blue-50/25 dark:hover:bg-slate-800/30 transition"
                      >
                        <div className="flex flex-col gap-2 md:grid md:grid-cols-[1fr_144px_144px_112px_76px] md:items-center md:gap-2.5">
                          {/* Название статьи + мобильные кнопки действий */}
                          <div className="flex items-center gap-1.5 min-w-0">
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
                              className="min-w-0 flex-1 text-sm bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 rounded-lg px-2 py-1 focus:outline-none transition"
                            />

                            {/* Мобильные иконки действий */}
                            <div className="flex md:hidden items-center gap-1 shrink-0">
                              {item.plan > 0 && item.fact !== item.plan && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateItem(cat.id, item.id, (it) => ({
                                      ...it,
                                      fact: it.plan,
                                    }))
                                  }
                                  className="p-1.5 rounded-lg text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 text-xs"
                                  title="Скопировать План в Факт"
                                >
                                  <ArrowRight size={13} />
                                </button>
                              )}
                              {showItemDescriptions && (
                                <button
                                  type="button"
                                  onClick={() => toggleNote(item.id)}
                                  className={`p-1.5 rounded-lg transition ${
                                    hasNote || isNoteOpen
                                      ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60'
                                      : 'text-slate-400 hover:text-blue-600'
                                  }`}
                                  title="Описание / заметка к статье"
                                >
                                  <FileText size={14} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(cat.id, item.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                                title="Удалить статью"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>

                          {/* Мобильная 2-колоночная сетка для сумм План и Факт */}
                          <div className="grid grid-cols-2 gap-2 md:contents">
                            <div>
                              <span className="block md:hidden text-[10px] font-medium text-slate-400 mb-0.5 pl-1">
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
                              <span className="block md:hidden text-[10px] font-medium text-slate-400 mb-0.5 pl-1">
                                Факт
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

                          {/* Отклонение по статье */}
                          <div
                            className={`text-xs tabular-nums md:text-right font-medium ${getDiffColorClass(
                              itemDiff
                            )} ${item.plan === 0 && item.fact === 0 ? 'hidden md:block' : ' pl-1 md:pl-0'}`}
                          >
                            {item.plan === 0 && item.fact === 0 ? (
                              '—'
                            ) : (
                              <>
                                <span className="md:hidden text-slate-400 font-normal mr-1">
                                  Отклонение:
                                </span>
                                {formatSignedMoney(itemDiff)}
                              </>
                            )}
                          </div>

                          {/* Десктопные кнопки действий */}
                          <div className="hidden md:flex items-center justify-end gap-1">
                            {item.plan > 0 && item.fact !== item.plan && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateItem(cat.id, item.id, (it) => ({
                                    ...it,
                                    fact: it.plan,
                                  }))
                                }
                                className="p-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 transition cursor-pointer"
                                title="Факт = План"
                              >
                                <ArrowRight size={14} />
                              </button>
                            )}

                            {showItemDescriptions && (
                              <button
                                type="button"
                                onClick={() => toggleNote(item.id)}
                                className={`p-1.5 rounded-lg transition cursor-pointer ${
                                  hasNote || isNoteOpen
                                    ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60'
                                    : 'text-slate-400 hover:text-blue-600 hover:bg-blue-50/50 dark:hover:bg-slate-800'
                                }`}
                                title="Подробное описание статьи"
                              >
                                <FileText size={14} />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleDeleteItem(cat.id, item.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
                              title="Удалить статью"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        {/* Превью заметки в свёрнутом виде (Контур 2) */}
                        {showItemDescriptions && hasNote && !isNoteOpen && (
                          <button
                            type="button"
                            onClick={() => toggleNote(item.id)}
                            className="mt-1.5 ml-2 text-left text-xs text-slate-500 dark:text-slate-400 hover:text-blue-600 line-clamp-1 cursor-pointer"
                          >
                            Заметка: {item.description}
                          </button>
                        )}

                        {/* Раскрываемое текстовое описание статьи (Контур 2) */}
                        {showItemDescriptions && isNoteOpen && (
                          <div className="mt-2 pl-2">
                            <textarea
                              rows={2}
                              value={item.description}
                              placeholder="Подробное описание (расчёт налога, показания счётчиков, условия платежа)..."
                              onChange={(e) =>
                                updateItem(cat.id, item.id, (it) => ({
                                  ...it,
                                  description: e.target.value,
                                }))
                              }
                              className="w-full text-xs rounded-xl p-2.5 bg-blue-50/50 dark:bg-slate-900/80 border border-blue-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 resize-y"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Кнопка добавления статьи */}
                  <div className="px-4 py-2.5 bg-white/30 dark:bg-slate-900/20">
                    <button
                      type="button"
                      onClick={() => handleAddItem(cat.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>Добавить статью</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}