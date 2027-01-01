import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  ChevronDown,
  ChevronRight,
  Edit3,
  PieChart,
} from 'lucide-react';
import type { EconomicInsight, MonthMetrics } from '../../core/calculator';
import {
  formatMoney,
  formatPercent,
  formatSignedMoney,
  safePercent,
} from '../../core/money';
import type { AppContour, Kopecks, MonthBudget } from '../../core/types';
import {
  categoriesToDonutSlices,
  CHART_PALETTE,
  ExpenseDonutChart,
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
  onGoToBudget: () => void;
  onGoToAnalytics: () => void;
  /** Компактная полоса паспорта семьи (для Семинара) или заметки месяца */
  topBannerSlot?: ReactNode;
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
  const [chartMode, setChartMode] = useState<'planfact' | 'donut'>('planfact');
  const [expandedExpCatId, setExpandedExpCatId] = useState<string | null>(null);

  const expenseRows = useMemo(() => {
    const catById = new Map(budget.expenseCategories.map((c) => [c.id, c]));
    return metrics.expenseCategories
      .filter((s) => s.plan > 0 || s.fact > 0)
      .sort((a, b) => (b.fact || b.plan) - (a.fact || a.plan))
      .map((summary, idx) => ({
        summary,
        items: (catById.get(summary.categoryId)?.items ?? []).filter(
          (i) => i.plan > 0 || i.fact > 0
        ),
        color: CHART_PALETTE[idx % CHART_PALETTE.length] ?? '#2563eb',
      }));
  }, [budget.expenseCategories, metrics.expenseCategories]);

  const incomeItems = useMemo(() => {
    return budget.incomeCategories
      .flatMap((cat) =>
        cat.items.map((item) => ({
          id: item.id,
          name: item.name,
          categoryName: cat.name.replace(/^\d+\.\s*/, ''),
          plan: item.plan,
          fact: item.fact,
        }))
      )
      .filter((it) => it.plan > 0 || it.fact > 0);
  }, [budget.incomeCategories]);

  const donutSlices = useMemo(
    () => categoriesToDonutSlices(metrics.expenseCategories),
    [metrics.expenseCategories]
  );

  const isEmptyMonth =
    metrics.totalIncomePlan === 0 &&
    metrics.totalIncomeFact === 0 &&
    metrics.totalExpensePlan === 0 &&
    metrics.totalExpenseFact === 0;

  return (
    <div className="space-y-3.5">
      {topBannerSlot}

      {/* Верхняя полоса из 4 компактных KPI */}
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
            расходы — здесь сразу появится живое табло со структурой категорий и графиками.
          </p>
          <button
            type="button"
            onClick={onGoToBudget}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
          >
            <Edit3 size={15} />
            <span>Заполнить бюджет месяца</span>
          </button>
        </div>
      ) : (
        /* Главная 3-колоночная Bento-сетка на один экран ноутбука */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          {/* ЛЕВАЯ КОЛОНКА (4/12): Сводка расходов по категориям с раскрытием статей */}
          <div className="lg:col-span-4 glass-card rounded-2xl p-4 flex flex-col justify-between h-full">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold tracking-tight">
                    Расходы по категориям
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Клик по категории покажет статьи
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onGoToBudget}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-inset text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:border-blue-400 cursor-pointer"
                >
                  <Edit3 size={12} />
                  <span>Править</span>
                </button>
              </div>

              <div className="space-y-1.5 max-h-[340px] overflow-y-auto glass-scroll pr-1">
                {expenseRows.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    Расходы ещё не внесены
                  </p>
                ) : (
                  expenseRows.map(({ summary, items, color }) => {
                    const cleanName = summary.name.replace(/^\d+\.\s*/, '');
                    const isOpen = expandedExpCatId === summary.categoryId;
                    const isOver = summary.plan > 0 && summary.fact > summary.plan;
                    const fillPct =
                      summary.plan > 0
                        ? Math.min(100, safePercent(summary.fact, summary.plan))
                        : summary.shareOfTotalFactPercent;

                    return (
                      <div
                        key={summary.categoryId}
                        className="rounded-xl glass-inset p-2.5 transition"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedExpCatId(isOpen ? null : summary.categoryId)
                          }
                          className="w-full text-left space-y-1.5 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {isOpen ? (
                                <ChevronDown size={13} className="text-slate-400 shrink-0" />
                              ) : (
                                <ChevronRight size={13} className="text-slate-400 shrink-0" />
                              )}
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: color }}
                              />
                              <span className="font-semibold truncate">{cleanName}</span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                              <span className="font-bold">
                                {formatMoney(summary.fact)}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900/80 text-blue-700 dark:text-blue-300 font-semibold">
                                {formatPercent(summary.shareOfTotalFactPercent)}
                              </span>
                            </div>
                          </div>

                          <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-700/70 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${Math.max(3, fillPct)}%`,
                                backgroundColor: isOver ? '#f43f5e' : color,
                              }}
                            />
                          </div>

                          <div className="flex items-center justify-between text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                            <span>План: {formatMoney(summary.plan)}</span>
                            {summary.diff !== 0 && (
                              <span
                                className={
                                  isOver
                                    ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                    : 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                }
                              >
                                {formatSignedMoney(summary.diff)}
                              </span>
                            )}
                          </div>
                        </button>

                        {isOpen && items.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-1 text-[11px] tabular-nums">
                            {items.map((it) => (
                              <div
                                key={it.id}
                                className="flex items-center justify-between gap-2 pl-4 text-slate-600 dark:text-slate-300"
                              >
                                <span className="truncate">{it.name}</span>
                                <span className="shrink-0">
                                  <span className="text-slate-400 mr-1">
                                    {formatMoney(it.plan)} /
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
                  })
                )}
              </div>
            </div>

            <div className="pt-2.5 mt-2.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs tabular-nums">
              <span className="font-bold text-slate-600 dark:text-slate-300">
                Итого расходы
              </span>
              <span>
                <span className="text-slate-400 mr-1.5">
                  {formatMoney(metrics.totalExpensePlan)} →
                </span>
                <strong className="text-sm">{formatMoney(metrics.totalExpenseFact)}</strong>
              </span>
            </div>
          </div>

          {/* ЦЕНТРАЛЬНАЯ КОЛОНКА (5/12): Переключаемый график План/Факт | Кольцо + 50/30/20 */}
          <div className="lg:col-span-5 flex flex-col gap-3.5 h-full">
            <div className="glass-card rounded-2xl p-4 flex-1 flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-bold tracking-tight">
                  {chartMode === 'planfact' ? 'План vs Факт по категориям' : 'Структура расходов'}
                </h3>
                <div className="inline-flex rounded-xl p-0.5 glass-inset">
                  <button
                    type="button"
                    onClick={() => setChartMode('planfact')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                      chartMode === 'planfact'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <BarChart3 size={12} />
                    <span>План / Факт</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('donut')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                      chartMode === 'donut'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <PieChart size={12} />
                    <span>Доли %</span>
                  </button>
                </div>
              </div>

              <div className="flex-1">
                {chartMode === 'planfact' ? (
                  <PlanFactBarChart
                    bare
                    title=""
                    categories={metrics.expenseCategories}
                  />
                ) : (
                  <ExpenseDonutChart
                    bare
                    compact
                    title=""
                    centerLabel="Расходы"
                    slices={donutSlices}
                  />
                )}
              </div>
            </div>

            <Rule503020Chart
              compact
              breakdown={metrics.rule503020}
              totalIncomeFact={metrics.totalIncomeFact}
            />
          </div>

          {/* ПРАВАЯ КОЛОНКА (3/12): Источники доходов + Ключевые сигналы и переход в «А что если?» */}
          <div className="lg:col-span-3 flex flex-col gap-3.5 h-full">
            {/* Компактная сводка доходов (как правый верхний блок в Excel) */}
            <div className="glass-card rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-bold tracking-tight">
                  Источники дохода
                </h3>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatMoney(metrics.totalIncomeFact)}
                </span>
              </div>

              <div className="space-y-1.5 max-h-40 overflow-y-auto glass-scroll pr-1">
                {incomeItems.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">Доходы не указаны</p>
                ) : (
                  incomeItems.map((inc) => (
                    <div
                      key={inc.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl glass-inset text-xs tabular-nums"
                    >
                      <span className="truncate font-medium">{inc.name}</span>
                      <div className="text-right shrink-0">
                        <div className="font-bold">{formatMoney(inc.fact)}</div>
                        {inc.plan > 0 && inc.plan !== inc.fact && (
                          <div className="text-[10px] text-slate-400">
                            план {formatMoney(inc.plan)}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Компактная диагностика + кнопка перехода в Стресс-тест */}
            <div className="flex-1 flex flex-col justify-between gap-3">
              <EconomicInsightsList
                compact
                title="Главные сигналы"
                insights={insights.slice(0, 2)}
              />

              <button
                type="button"
                onClick={onGoToAnalytics}
                className="w-full glass-card rounded-2xl px-4 py-3 flex items-center justify-between gap-2 text-left hover:border-blue-400 transition cursor-pointer group"
              >
                <div>
                  <div className="text-xs font-bold text-blue-700 dark:text-blue-300">
                    Песочница «А что если?»
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Проверить инфляцию и шоки
                  </div>
                </div>
                <ArrowUpRight
                  size={16}
                  className="text-blue-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0"
                />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}