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
    <div className="space-y-3.5">
      {/* Компактная шапка выбора диапазона 2–24 мес. */}
      <div className="glass-card rounded-2xl px-4 py-3 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <div className="flex items-center gap-2">
            <CalendarRange size={16} className="text-blue-600 dark:text-blue-400" />
            <h2 className="text-sm sm:text-base font-bold tracking-tight">
              Динамика за период (2–{MAX_ANALYTICS_MONTHS} мес.)
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Окно: <strong>{analytics.monthsInRange} мес.</strong> • Заполнено:{' '}
            <strong>{analytics.existingMonthsCount}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl p-0.5 glass-inset">
            {PRESET_OPTIONS.map((preset) => {
              const isCurrent = analytics.monthsInRange === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums transition cursor-pointer ${
                    isCurrent
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-blue-600'
                  }`}
                >
                  {preset}м
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 text-xs tabular-nums">
            <input
              type="month"
              value={startMonth}
              aria-label="Начальный месяц периода"
              onChange={(e) => {
                if (e.target.value) onChangeRange(e.target.value, endMonth);
              }}
              className="py-1 px-2 rounded-lg glass-inset focus:outline-none focus:border-blue-500"
            />
            <span className="text-slate-400">→</span>
            <input
              type="month"
              value={endMonth}
              aria-label="Конечный месяц периода"
              onChange={(e) => {
                if (e.target.value) onChangeRange(startMonth, e.target.value);
              }}
              className="py-1 px-2 rounded-lg glass-inset focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>
      </div>

      {analytics.existingMonthsCount < 2 && (
        <div className="glass-card rounded-2xl px-4 py-2.5 border-blue-300/80 dark:border-blue-800/70 flex flex-wrap items-center justify-between gap-2.5">
          <span className="text-xs text-slate-700 dark:text-slate-200">
            Сейчас в окне создан {analytics.existingMonthsCount} месяц. Добавьте следующий месяц в
            верхней линейке, чтобы сравнивать динамику между месяцами.
          </span>
          <button
            type="button"
            onClick={onCreateNextMonth}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            <PlusCircle size={14} />
            <span>+ Следующий месяц</span>
          </button>
        </div>
      )}

      {/* 4 компактные карточки итогов периода */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
        <div className="glass-card rounded-2xl px-4 py-3 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Заработано за период</span>
            <TrendingUp size={15} className="text-emerald-500" />
          </div>
          <div className="text-lg sm:text-xl font-bold">
            {formatMoney(analytics.totalIncomeFact)}
          </div>
          <div className="text-[11px] text-slate-500">
            Среднее: <strong>{formatMoney(analytics.avgMonthlyIncomeFact)}</strong>/мес.
          </div>
        </div>

        <div className="glass-card rounded-2xl px-4 py-3 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Потрачено за период</span>
            <TrendingDown size={15} className="text-rose-500" />
          </div>
          <div className="text-lg sm:text-xl font-bold">
            {formatMoney(analytics.totalExpenseFact)}
          </div>
          <div className="text-[11px] text-slate-500">
            Среднее: <strong>{formatMoney(analytics.avgMonthlyExpenseFact)}</strong>/мес.
          </div>
        </div>

        <div className="glass-card rounded-2xl px-4 py-3 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Чистый поток</span>
            <Wallet size={15} className="text-blue-600 dark:text-blue-400" />
          </div>
          <div
            className={`text-lg sm:text-xl font-bold ${
              analytics.totalNetFact >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatSignedMoney(analytics.totalNetFact)}
          </div>
          <div className="text-[11px] text-slate-500">
            Норма сбережений: <strong>{formatPercent(analytics.overallSavingsRatePercent)}</strong>
          </div>
        </div>

        <div className="glass-card rounded-2xl px-4 py-3 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Копилка на конец</span>
            <PiggyBank size={15} className="text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-lg sm:text-xl font-bold text-blue-700 dark:text-blue-300">
            {formatMoney(analytics.reserveEnd)}
          </div>
          <div className="text-[11px] text-slate-500">
            Старт {formatMoney(analytics.reserveStart)} ({formatSignedMoney(analytics.reserveDelta)})
          </div>
        </div>
      </div>

      {/* Главные графики динамики потоков и копилки (ровная высота items-stretch) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-stretch">
        <TimelineCashflowChart timeline={analytics.timeline} />
        <ReserveGrowthChart
          timeline={analytics.timeline}
          reserveStart={analytics.reserveStart}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-stretch">
        <ExpenseDonutChart
          slices={categoriesToDonutSlices(analytics.expenseCategories)}
          title="Структура расходов за период"
          centerLabel="За период"
        />
        <PlanFactBarChart
          categories={analytics.expenseCategories}
          title="Исполнение плана за период"
        />
      </div>

      {/* Сквозная сводная таблица по категориям и статьям */}
      <div className="glass-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs sm:text-sm font-bold tracking-tight">
              Сквозная детализация по категориям и статьям за период
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Кликните на категорию для просмотра вложенных статей и среднемесячных сумм
            </p>
          </div>

          <div className="inline-flex rounded-xl p-0.5 glass-inset">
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
          <p className="text-xs text-slate-500 py-3 text-center">
            За выбранный период ещё нет заполненных сумм.
          </p>
        ) : (
          <div className="overflow-x-auto glass-scroll">
            <table className="w-full text-xs tabular-nums border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-left">
                  <th className="py-2 pr-3 font-semibold">Категория / Статья</th>
                  <th className="py-2 px-2 text-right font-semibold">План</th>
                  <th className="py-2 px-2 text-right font-semibold">Факт</th>
                  <th className="py-2 px-2 text-right font-semibold">Среднее/мес.</th>
                  <th className="py-2 px-2 text-right font-semibold">Разница</th>
                  <th className="py-2 pl-2 text-right font-semibold">Доля</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {activeCategories.map((cat) => {
                  const isExpanded = Boolean(expandedCatIds[cat.categoryId]);
                  const activeItems = cat.items.filter((i) => i.plan > 0 || i.fact > 0);
                  const isBadDiff = tableFlow === 'expense' ? cat.diff > 0 : cat.diff < 0;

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
        <td className="py-2 pr-3 flex items-center gap-1.5">
          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <span>{cat.name}</span>
        </td>
        <td className="py-2 px-2 text-right text-slate-600 dark:text-slate-300">
          {formatMoney(cat.plan)}
        </td>
        <td className="py-2 px-2 text-right">{formatMoney(cat.fact)}</td>
        <td className="py-2 px-2 text-right text-slate-600 dark:text-slate-300">
          {formatMoney(cat.avgMonthlyFact)}
        </td>
        <td
          className={`py-2 px-2 text-right ${
            cat.diff === 0
              ? 'text-slate-400'
              : isBadDiff
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
          }`}
        >
          {formatSignedMoney(cat.diff)}
        </td>
        <td className="py-2 pl-2 text-right text-blue-700 dark:text-blue-300">
          {formatPercent(cat.shareOfPeriodFactPercent)}
        </td>
      </tr>

      {isExpanded &&
        activeItems.map((item) => {
          const itemBad = tableFlow === 'expense' ? item.diff > 0 : item.diff < 0;
          return (
            <tr
              key={item.itemId}
              className="bg-blue-50/25 dark:bg-slate-900/40 text-[11px] text-slate-600 dark:text-slate-300"
            >
              <td className="py-1.5 pl-6 pr-3">
                <div className="font-medium text-slate-800 dark:text-slate-200">{item.name}</div>
                {item.description.trim() !== '' && (
                  <div className="text-[10px] text-slate-400">{item.description}</div>
                )}
              </td>
              <td className="py-1.5 px-2 text-right">{formatMoney(item.plan)}</td>
              <td className="py-1.5 px-2 text-right font-medium text-slate-900 dark:text-white">
                {formatMoney(item.fact)}
              </td>
              <td className="py-1.5 px-2 text-right">{formatMoney(item.avgMonthlyFact)}</td>
              <td
                className={`py-1.5 px-2 text-right ${
                  item.diff === 0
                    ? 'text-slate-400'
                    : itemBad
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {formatSignedMoney(item.diff)}
              </td>
              <td className="py-1.5 pl-2 text-right text-slate-400">—</td>
            </tr>
          );
        })}
    </>
  );
}