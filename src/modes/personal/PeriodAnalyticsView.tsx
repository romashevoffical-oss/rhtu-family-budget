import { useState } from 'react';
import {
  CalendarRange,
  ChevronDown,
  ChevronRight,
  PiggyBank,
  PlusCircle,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  categoriesToDonutSlices,
  ExpenseDonutChart,
  PlanFactBarChart,
  ReserveGrowthChart,
  TimelineCashflowChart,
} from '../../components/shared/Charts';
import {
  MAX_ANALYTICS_MONTHS,
  type AggregatedCategoryAnalytics,
  type AnalyticsPresetMonths,
  type PeriodAnalyticsResult,
} from '../../core/analytics';
import { formatMoney, formatPercent, formatSignedMoney } from '../../core/money';
import type { FlowType, MonthKey } from '../../core/types';

export interface PeriodAnalyticsViewProps {
  startMonth: MonthKey;
  endMonth: MonthKey;
  analytics: PeriodAnalyticsResult;
  onChangeRange: (start: MonthKey, end: MonthKey) => void;
  onApplyPreset: (presetMonths: AnalyticsPresetMonths) => void;
  onCreateNextMonth: () => void;
}

const PRESET_OPTIONS: readonly AnalyticsPresetMonths[] = [2, 3, 6, 12, 24];

export function PeriodAnalyticsView({
  startMonth,
  endMonth,
  analytics,
  onChangeRange,
  onApplyPreset,
  onCreateNextMonth,
}: PeriodAnalyticsViewProps) {
  const [tableFlow, setTableFlow] = useState<FlowType>('expense');
  const [expandedCatIds, setExpandedCatIds] = useState<Record<string, boolean>>({});

  const tableCategories: AggregatedCategoryAnalytics[] =
    tableFlow === 'expense' ? analytics.expenseCategories : analytics.incomeCategories;

  const activeCategories = tableCategories.filter((c) => c.plan > 0 || c.fact > 0);

  const toggleCat = (id: string) => {
    setExpandedCatIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-5">
      {/* Панель выбора произвольного периода 2–24 мес. */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CalendarRange size={18} className="text-blue-600 dark:text-blue-400" />
            <h2 className="text-base sm:text-lg font-bold tracking-tight">
              Аналитика за выбранный период (от 2 до {MAX_ANALYTICS_MONTHS} месяцев)
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Окно: <strong>{analytics.monthsInRange} мес.</strong> • Создано месяцев в окне:{' '}
            <strong>{analytics.existingMonthsCount}</strong> • С заполненным фактом:{' '}
            <strong>{analytics.filledFactMonthsCount}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Быстрые пресеты длины окна */}
          <div className="inline-flex rounded-xl p-1 bg-blue-50/80 dark:bg-slate-800/90 border border-blue-100 dark:border-slate-700">
            {PRESET_OPTIONS.map((preset) => {
              const isCurrent = analytics.monthsInRange === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums transition cursor-pointer ${
                    isCurrent
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-blue-600'
                  }`}
                >
                  {preset} мес.
                </button>
              );
            })}
          </div>

          {/* Точный выбор дат С -> По */}
          <div className="flex items-center gap-1.5 text-xs tabular-nums">
            <input
              type="month"
              value={startMonth}
              aria-label="Начальный месяц аналитики"
              onChange={(e) => {
                if (e.target.value) onChangeRange(e.target.value, endMonth);
              }}
              className="py-1.5 px-2.5 rounded-xl border bg-white/90 dark:bg-slate-900 border-slate-200 dark:border-slate-700 focus:outline-none focus:border-blue-500"
            />
            <span className="text-slate-400">→</span>
            <input
              type="month"
              value={endMonth}
              aria-label="Конечный месяц аналитики"
              onChange={(e) => {
                if (e.target.value) onChangeRange(startMonth, e.target.value);
              }}
              className="py-1.5 px-2.5 rounded-xl border bg-white/90 dark:bg-slate-900 border-slate-200 dark:border-slate-700 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Подсказка, если в песочнице пока создан только 1 месяц */}
      {analytics.existingMonthsCount < 2 && (
        <div className="glass-panel rounded-2xl p-4 border-blue-300/80 dark:border-blue-800/70 bg-blue-50/60 dark:bg-blue-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
            <strong>Подсказка:</strong> В выбранном диапазоне сейчас заполнен{' '}
            {analytics.existingMonthsCount} месяц. Чтобы сравнивать динамику от 2 месяцев и более,
            добавьте следующий месяц по вашему живому шаблону.
          </div>
          <button
            type="button"
            onClick={onCreateNextMonth}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            <PlusCircle size={15} />
            <span>Создать следующий месяц</span>
          </button>
        </div>
      )}

      {/* 4 сводные карточки за весь период */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 tabular-nums">
        <div className="glass-panel rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Заработано за период</span>
            <TrendingUp size={16} className="text-emerald-500" />
          </div>
          <div className="text-xl sm:text-2xl font-bold">
            {formatMoney(analytics.totalIncomeFact)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            В среднем: <strong>{formatMoney(analytics.avgMonthlyIncomeFact)}</strong> / мес.
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Потрачено за период</span>
            <TrendingDown size={16} className="text-rose-500" />
          </div>
          <div className="text-xl sm:text-2xl font-bold">
            {formatMoney(analytics.totalExpenseFact)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            В среднем: <strong>{formatMoney(analytics.avgMonthlyExpenseFact)}</strong> / мес.
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Чистый денежный поток</span>
            <Wallet size={16} className="text-blue-600 dark:text-blue-400" />
          </div>
          <div
            className={`text-xl sm:text-2xl font-bold ${
              analytics.totalNetFact >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatSignedMoney(analytics.totalNetFact)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Норма сбережений: <strong>{formatPercent(analytics.overallSavingsRatePercent)}</strong>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Копилка на конец периода</span>
            <PiggyBank size={16} className="text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-blue-700 dark:text-blue-300">
            {formatMoney(analytics.reserveEnd)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Старт: {formatMoney(analytics.reserveStart)} ({formatSignedMoney(analytics.reserveDelta)})
          </div>
        </div>
      </div>

      {/* Помесячные SVG-графики потоков и копилки */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <TimelineCashflowChart timeline={analytics.timeline} />
        <ReserveGrowthChart
          timeline={analytics.timeline}
          reserveStart={analytics.reserveStart}
        />
      </div>

      {/* Структура расходов и исполнение плана за весь период */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ExpenseDonutChart
          slices={categoriesToDonutSlices(analytics.expenseCategories)}
          title="Структура расходов за выбранный период"
          centerLabel="За период"
        />
        <PlanFactBarChart
          categories={analytics.expenseCategories}
          title="Дисциплина за период: План vs Факт"
        />
      </div>

      {/* Сквозная сводная таблица по категориям и статьям за период */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold tracking-tight">
              Сводная детализация по категориям и статьям за период
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Нажмите на категорию, чтобы раскрыть суммы и средние значения по каждой статье
            </p>
          </div>

          <div className="inline-flex rounded-xl p-1 bg-blue-50/80 dark:bg-slate-800 border border-blue-100 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setTableFlow('expense')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                tableFlow === 'expense'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Расходы
            </button>
            <button
              type="button"
              onClick={() => setTableFlow('income')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                tableFlow === 'income'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Доходы
            </button>
          </div>
        </div>

        {activeCategories.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            За выбранный период ещё нет заполненных сумм.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm tabular-nums border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-left">
                  <th className="py-2 pr-3 font-semibold">Категория / Статья</th>
                  <th className="py-2 px-2 text-right font-semibold">План</th>
                  <th className="py-2 px-2 text-right font-semibold">Факт</th>
                  <th className="py-2 px-2 text-right font-semibold">Среднее / мес.</th>
                  <th className="py-2 px-2 text-right font-semibold">Отклонение</th>
                  <th className="py-2 pl-2 text-right font-semibold">Доля</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {activeCategories.map((cat) => {
                  const isExpanded = Boolean(expandedCatIds[cat.categoryId]);
                  const activeItems = cat.items.filter((i) => i.plan > 0 || i.fact > 0);
                  const isBadDiff =
                    tableFlow === 'expense' ? cat.diff > 0 : cat.diff < 0;

                  return (
                    <CategoryPeriodRows
                      key={cat.categoryId}
                      cat={cat}
                      activeItems={activeItems}
                      isExpanded={isExpanded}
                      isBadDiff={isBadDiff}
                      tableFlow={tableFlow}
                      onToggle={() => toggleCat(cat.categoryId)}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function CategoryPeriodRows({
  cat,
  activeItems,
  isExpanded,
  isBadDiff,
  tableFlow,
  onToggle,
}: {
  cat: AggregatedCategoryAnalytics;
  activeItems: AggregatedCategoryAnalytics['items'];
  isExpanded: boolean;
  isBadDiff: boolean;
  tableFlow: FlowType;
  onToggle: () => void;
}) {
  return (
    <>
      <tr
        onClick={onToggle}
        className="hover:bg-blue-50/50 dark:hover:bg-slate-800/50 cursor-pointer font-semibold"
      >
        <td className="py-2.5 pr-3 flex items-center gap-1.5">
          {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          <span>{cat.name}</span>
        </td>
        <td className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300">
          {formatMoney(cat.plan)}
        </td>
        <td className="py-2.5 px-2 text-right">{formatMoney(cat.fact)}</td>
        <td className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300">
          {formatMoney(cat.avgMonthlyFact)}
        </td>
        <td
          className={`py-2.5 px-2 text-right ${
            cat.diff === 0
              ? 'text-slate-400'
              : isBadDiff
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
          }`}
        >
          {formatSignedMoney(cat.diff)}
        </td>
        <td className="py-2.5 pl-2 text-right text-blue-700 dark:text-blue-300">
          {formatPercent(cat.shareOfPeriodFactPercent)}
        </td>
      </tr>

      {isExpanded &&
        activeItems.map((item) => {
          const itemBad = tableFlow === 'expense' ? item.diff > 0 : item.diff < 0;
          return (
            <tr
              key={item.itemId}
              className="bg-blue-50/25 dark:bg-slate-900/40 text-xs text-slate-600 dark:text-slate-300"
            >
              <td className="py-2 pl-7 pr-3">
                <div className="font-medium text-slate-800 dark:text-slate-200">{item.name}</div>
                {item.description.trim() !== '' && (
                  <div className="text-[11px] text-slate-400">{item.description}</div>
                )}
              </td>
              <td className="py-2 px-2 text-right">{formatMoney(item.plan)}</td>
              <td className="py-2 px-2 text-right font-medium text-slate-900 dark:text-white">
                {formatMoney(item.fact)}
              </td>
              <td className="py-2 px-2 text-right">{formatMoney(item.avgMonthlyFact)}</td>
              <td
                className={`py-2 px-2 text-right ${
                  item.diff === 0
                    ? 'text-slate-400'
                    : itemBad
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {formatSignedMoney(item.diff)}
              </td>
              <td className="py-2 pl-2 text-right text-slate-400">—</td>
            </tr>
          );
        })}
    </>
  );
}