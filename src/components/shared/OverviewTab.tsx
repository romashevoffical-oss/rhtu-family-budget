import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Edit3,
} from 'lucide-react';
import type { CategorySummary, EconomicInsight, MonthMetrics } from '../../core/calculator';
import {
  formatMoney,
  formatPercent,
  formatSignedMoney,
} from '../../core/money';
import type {
  AppContour,
  BudgetCategory,
  BudgetItem,
  FlowType,
  Kopecks,
  MonthBudget,
} from '../../core/types';
import {
  getCategoryColor,
  PlanFactBarChart,
  Rule503020Chart,
} from './Charts';
import { EconomicInsightsList, KpiCards } from './KpiCards';

export interface OverviewTabProps {
  contour: AppContour;
  budget: MonthBudget;
  metrics: MonthMetrics;
  insights: EconomicInsight[];
  currentReserve: Kopecks;
  closingReserve?: Kopecks;
  membersCount?: number;
  onGoToBudget: (flow?: FlowType) => void;
  onGoToAnalytics: () => void;
  /** Компактная полоса паспорта семьи (для Семинара) */
  topBannerSlot?: ReactNode;
}

interface CategoryDisplayRow {
  summary: CategorySummary;
  items: BudgetItem[];
  color: string;
}

function buildCategoryRows(
  rawCategories: BudgetCategory[],
  summaries: CategorySummary[]
): CategoryDisplayRow[] {
  const catById = new Map(rawCategories.map((c) => [c.id, c]));
  return summaries
    .map((summary, idx) => ({
      summary,
      items: (catById.get(summary.categoryId)?.items ?? []).filter(
        (i) => i.plan > 0 || i.fact > 0
      ),
      color: getCategoryColor(summary.categoryId, idx),
    }))
    .filter(({ summary }) => summary.plan > 0 || summary.fact > 0)
    .sort((a, b) => (b.summary.fact || b.summary.plan) - (a.summary.fact || a.summary.plan));
}

interface CategoryColumnProps {
  title: string;
  subtitle: string;
  emptyText: string;
  totalLabel: string;
  rows: CategoryDisplayRow[];
  totalPlan: Kopecks;
  totalFact: Kopecks;
  expandedIds: Record<string, boolean>;
  onToggleCategory: (categoryId: string) => void;
  onEdit: () => void;
}

function CategoryOverviewColumn({
  title,
  subtitle,
  emptyText,
  totalLabel,
  rows,
  totalPlan,
  totalFact,
  expandedIds,
  onToggleCategory,
  onEdit,
}: CategoryColumnProps) {
  return (
    <div className="h-full min-w-0 flex flex-col justify-between space-y-3">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold tracking-tight">{title}</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg glass-inset text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-300 transition cursor-pointer shrink-0"
          >
            <Edit3 size={12} />
            <span>Править</span>
          </button>
        </div>

        {rows.length === 0 ? (
          <div className="rounded-xl glass-inset py-8 px-4 text-center text-xs text-slate-400">
            {emptyText}
          </div>
        ) : (
          <div className="space-y-2">
            {rows.map(({ summary, items, color }) => {
              const cleanName = summary.name.replace(/^\d+\.\s*/, '');
              const isOpen = Boolean(expandedIds[summary.categoryId]);
              const sharePercent =
                totalFact > 0
                  ? summary.shareOfTotalFactPercent
                  : summary.shareOfTotalPlanPercent;

              return (
                <div
                  key={summary.categoryId}
                  className="rounded-xl glass-inset p-2.5 sm:p-3 transition hover:border-slate-300 dark:hover:border-slate-600"
                >
                  <button
                    type="button"
                    onClick={() => onToggleCategory(summary.categoryId)}
                    className="w-full text-left space-y-1.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
                      <div className="flex items-center gap-2 min-w-0">
                        {isOpen ? (
                          <ChevronDown size={14} className="text-slate-400 shrink-0" />
                        ) : (
                          <ChevronRight size={14} className="text-slate-400 shrink-0" />
                        )}
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        <span className="font-semibold truncate">{cleanName}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatMoney(summary.fact)}
                        </span>
                        <span
                          className="text-[11px] px-1.5 py-0.5 rounded-md font-semibold bg-white/85 dark:bg-slate-900/85 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700/70"
                          title="Доля категории в общем объёме"
                        >
                          {formatPercent(sharePercent)}
                        </span>
                      </div>
                    </div>

                    {/* Полоса доли категории — всегда строго в её собственном цвете */}
                    <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-700/70 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${Math.max(3, Math.min(100, sharePercent))}%`,
                          backgroundColor: color,
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      <span>План: {formatMoney(summary.plan)}</span>
                      <span>
                        {items.length}{' '}
                        {items.length === 1
                          ? 'статья'
                          : items.length >= 2 && items.length <= 4
                            ? 'статьи'
                            : 'статей'}
                      </span>
                    </div>
                  </button>

                  {isOpen && items.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-slate-200/75 dark:border-slate-700/75 space-y-1.5 text-xs tabular-nums">
                      {items.map((it) => (
                        <div
                          key={it.id}
                          className="flex items-center justify-between gap-2 pl-5 text-slate-600 dark:text-slate-300"
                        >
                          <div className="min-w-0 flex items-center gap-1.5">
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0 opacity-75"
                              style={{ backgroundColor: color }}
                            />
                            <span className="truncate">{it.name}</span>
                          </div>
                          <span className="shrink-0">
                            <span className="text-slate-400 mr-1.5 text-[11px]">
                              план {formatMoney(it.plan)} /
                            </span>
                            <strong className="text-slate-900 dark:text-white">
                              {formatMoney(it.fact)}
                            </strong>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs sm:text-sm tabular-nums">
        <span className="font-bold text-slate-700 dark:text-slate-200">{totalLabel}</span>
        <span>
          <span className="text-slate-400 text-xs mr-2">
            План {formatMoney(totalPlan)} →
          </span>
          <strong className="text-slate-900 dark:text-white">
            {formatMoney(totalFact)}
          </strong>
        </span>
      </div>
    </div>
  );
}

export function OverviewTab({
  contour,
  budget,
  metrics,
  insights,
  currentReserve,
  closingReserve,
  membersCount = 1,
  onGoToBudget,
  onGoToAnalytics,
  topBannerSlot,
}: OverviewTabProps) {
  const [expandedCatIds, setExpandedCatIds] = useState<Record<string, boolean>>({});
  const [planFactFlow, setPlanFactFlow] = useState<FlowType>('expense');

  const expenseRows = useMemo(
    () => buildCategoryRows(budget.expenseCategories, metrics.expenseCategories),
    [budget.expenseCategories, metrics.expenseCategories]
  );

  const incomeRows = useMemo(
    () => buildCategoryRows(budget.incomeCategories, metrics.incomeCategories),
    [budget.incomeCategories, metrics.incomeCategories]
  );

  const toggleCategory = (categoryId: string) => {
    setExpandedCatIds((prev) => ({
      ...prev,
      [categoryId]: !prev[categoryId],
    }));
  };

  const isEmptyMonth =
    metrics.totalIncomePlan === 0 &&
    metrics.totalIncomeFact === 0 &&
    metrics.totalExpensePlan === 0 &&
    metrics.totalExpenseFact === 0;

  return (
    <div className="space-y-4">
      {topBannerSlot}

      {/* 1. ШАПКА KPI: Заработали / Потратили / Баланс / Подушка */}
      <KpiCards
        metrics={metrics}
        contour={contour}
        currentReserve={currentReserve}
        closingReserve={closingReserve}
        membersCount={membersCount}
      />

      {isEmptyMonth ? (
        <div className="glass-card rounded-2xl p-8 text-center space-y-3">
          <h3 className="text-base sm:text-lg font-bold">
            Этот месяц пока пуст (чистая песочница)
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
            Перейдите во вкладку «Бюджет», чтобы заполнить плановые и фактические доходы и
            расходы — здесь сразу появятся категории, сравнение плана с фактом и сигналы.
          </p>
          <button
            type="button"
            onClick={() => onGoToBudget()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
          >
            <Edit3 size={15} />
            <span>Заполнить бюджет месяца</span>
          </button>
        </div>
      ) : (
        <>
          {/* 2. СТРОГО СИММЕТРИЧНЫЙ БЛОК 50 / 1px / 50 (РАСХОДЫ И ДОХОДЫ БЕЗ СКРОЛЛБАРА) */}
          <section className="glass-card rounded-2xl p-4 sm:p-5">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] gap-5 lg:gap-7 items-stretch">
              <CategoryOverviewColumn
                title="Расходы по категориям"
                subtitle="Нажмите на категорию, чтобы раскрыть вложенные статьи"
                emptyText="Расходы в этом месяце ещё не заполнены"
                totalLabel="Итого расходы"
                rows={expenseRows}
                totalPlan={metrics.totalExpensePlan}
                totalFact={metrics.totalExpenseFact}
                expandedIds={expandedCatIds}
                onToggleCategory={toggleCategory}
                onEdit={() => onGoToBudget('expense')}
              />

              {/* Центральный разделитель: горизонтальный на мобильном, строго по оси 50% на ноутбуке */}
              <div
                aria-hidden="true"
                className="h-px lg:h-auto lg:w-px bg-slate-200/85 dark:bg-slate-800 self-stretch"
              />

              <CategoryOverviewColumn
                title="Доходы по категориям"
                subtitle="Нажмите на категорию, чтобы раскрыть источники поступлений"
                emptyText="Доходы в этом месяце ещё не заполнены"
                totalLabel="Итого доходы"
                rows={incomeRows}
                totalPlan={metrics.totalIncomePlan}
                totalFact={metrics.totalIncomeFact}
                expandedIds={expandedCatIds}
                onToggleCategory={toggleCategory}
                onEdit={() => onGoToBudget('income')}
              />
            </div>
          </section>

          {/* 3. НИЖНИЙ АНАЛИТИЧЕСКИЙ БЛОК: План против факта + Пропорция 50/30/20 + Главные сигналы */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Левая половина (6/12): План против факта (строго Синий и Красный) */}
            <div className="lg:col-span-6 glass-card rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-bold tracking-tight">
                    План против факта
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Синий — в рамках плана • Красный — отклонение не в пользу бюджета
                  </p>
                </div>

                <div className="inline-flex rounded-xl p-0.5 glass-inset">
                  <button
                    type="button"
                    onClick={() => setPlanFactFlow('expense')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      planFactFlow === 'expense'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Расходы
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlanFactFlow('income')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      planFactFlow === 'income'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Доходы
                  </button>
                </div>
              </div>

              <PlanFactBarChart
                bare
                title=""
                isIncome={planFactFlow === 'income'}
                categories={
                  planFactFlow === 'expense'
                    ? metrics.expenseCategories
                    : metrics.incomeCategories
                }
              />

              <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                <span className="text-slate-500 dark:text-slate-400">
                  Общее отклонение ({planFactFlow === 'expense' ? 'расходы' : 'доходы'}):
                </span>
                {planFactFlow === 'expense' ? (
                  <span
                    className={`font-bold ${
                      metrics.totalExpenseDiff > 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-blue-600 dark:text-blue-400'
                    }`}
                  >
                    {formatSignedMoney(metrics.totalExpenseDiff)}
                  </span>
                ) : (
                  <span
                    className={`font-bold ${
                      metrics.totalIncomeDiff < 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-blue-600 dark:text-blue-400'
                    }`}
                  >
                    {formatSignedMoney(metrics.totalIncomeDiff)}
                  </span>
                )}
              </div>
            </div>

            {/* Правая половина (6/12): Пропорция 50/30/20 + Главные сигналы */}
            <div className="lg:col-span-6 space-y-4">
              <Rule503020Chart
                breakdown={metrics.rule503020}
                totalIncomeFact={metrics.totalIncomeFact}
              />

              <EconomicInsightsList
                compact
                title="Главные сигналы"
                insights={insights}
              />

              <button
                type="button"
                onClick={onGoToAnalytics}
                className="w-full glass-card rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left hover:border-blue-400 transition cursor-pointer group"
              >
                <div>
                  <div className="text-xs sm:text-sm font-bold text-blue-700 dark:text-blue-300">
                    Открыть песочницу «А что если?»
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Проверить устойчивость бюджета к росту цен, потере подработки и разовым шокам
                  </div>
                </div>
                <ArrowUpRight
                  size={17}
                  className="text-blue-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0"
                />
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}