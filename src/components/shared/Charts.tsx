import { useState } from 'react';
import type { AggregatedCategoryAnalytics, TimelineMonthPoint } from '../../core/analytics';
import type { CategorySummary, Rule503020Breakdown } from '../../core/calculator';
import {
  formatCompactMoney,
  formatMoney,
  formatPercent,
  formatSignedMoney,
  safePercent,
} from '../../core/money';
import type { Kopecks } from '../../core/types';

/**
 * Индивидуальная палитра категорий.
 * Намеренно НЕ содержит сигнальный красный (#ef4444) и сравнительный синий (#2563eb),
 * которые зарезервированы исключительно для графика «План против факта».
 */
export const CATEGORY_PALETTE = [
  '#0d9488', // бирюзовый (Teal)
  '#f59e0b', // янтарный (Amber)
  '#8b5cf6', // фиолетовый (Violet)
  '#10b981', // изумрудный (Emerald)
  '#06b6d4', // небесно-голубой (Cyan)
  '#d946ef', // орхидея (Orchid)
  '#84cc16', // лаймовый (Lime)
  '#6366f1', // индиго-лавандовый (Indigo)
  '#eab308', // золотой (Gold)
  '#14b8a6', // морская волна (Turquoise)
  '#a855f7', // аметистовый (Purple)
  '#64748b', // сланцевый (Slate)
] as const;

export const CHART_PALETTE = CATEGORY_PALETTE;

const FIXED_CATEGORY_COLORS: Readonly<Record<string, string>> = {
  // Расходы (9 базовых категорий)
  'exp-housing': '#0d9488',
  'exp-food': '#f59e0b',
  'exp-transport': '#06b6d4',
  'exp-taxes': '#8b5cf6',
  'exp-debt': '#64748b',
  'exp-health': '#10b981',
  'exp-clothing': '#d946ef',
  'exp-education': '#84cc16',
  'exp-leisure': '#eab308',
  // Доходы (3 базовые категории)
  'inc-primary': '#10b981',
  'inc-additional': '#06b6d4',
  'inc-social': '#a855f7',
};

/** Возвращает стабильный собственный цвет категории независимо от выполнения плана */
export function getCategoryColor(categoryId: string, fallbackIndex = 0): string {
  const fixed = FIXED_CATEGORY_COLORS[categoryId];
  if (fixed) return fixed;

  let hash = 0;
  for (let i = 0; i < categoryId.length; i += 1) {
    hash = (hash * 31 + categoryId.charCodeAt(i)) >>> 0;
  }
  const idx = (hash + fallbackIndex) % CATEGORY_PALETTE.length;
  return CATEGORY_PALETTE[idx] ?? '#0d9488';
}

export interface DonutSlice {
  id: string;
  name: string;
  amount: Kopecks;
  sharePercent: number;
  color: string;
}

/** Адаптер категорий месяца или периода в сегменты кольцевой диаграммы */
export function categoriesToDonutSlices(
  categories: ReadonlyArray<CategorySummary | AggregatedCategoryAnalytics>,
  usePlan = false
): DonutSlice[] {
  const raw = categories
    .map((c, idx) => ({
      id: c.categoryId,
      name: c.name.replace(/^\d+\.\s*/, ''),
      amount: usePlan ? c.plan : c.fact,
      color: getCategoryColor(c.categoryId, idx),
    }))
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const total = raw.reduce((acc, s) => acc + s.amount, 0);
  return raw.map((s) => ({
    ...s,
    sharePercent: safePercent(s.amount, total),
  }));
}

/* ============================================================================
 * 1. КОЛЬЦЕВАЯ ДИАГРАММА СТРУКТУРЫ (ПОЛНЫЙ СПИСОК БЕЗ СКРОЛЛА)
 * ========================================================================== */

export interface ExpenseDonutChartProps {
  slices: DonutSlice[];
  title?: string;
  centerLabel?: string;
  compact?: boolean;
  bare?: boolean;
}

export function ExpenseDonutChart({
  slices,
  title = 'Структура расходов по категориям',
  centerLabel = 'Всего',
  compact = false,
  bare = false,
}: ExpenseDonutChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const total = slices.reduce((sum, s) => sum + s.amount, 0);

  const wrapperCls = bare
    ? 'flex flex-col h-full justify-between space-y-3'
    : 'glass-card rounded-2xl p-4 flex flex-col h-full justify-between space-y-3';

  if (slices.length === 0 || total <= 0) {
    return (
      <div
        className={`${
          bare ? '' : 'glass-card rounded-2xl p-5'
        } flex flex-col justify-center items-center text-center h-full min-h-[180px]`}
      >
        {title && (
          <div className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">
            {title}
          </div>
        )}
        <p className="text-xs text-slate-400 mt-1">
          Заполните суммы статей, чтобы увидеть структуру в процентах.
        </p>
      </div>
    );
  }

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  let accumulatedLength = 0;
  const activeSlice = slices.find((s) => s.id === hoveredId) ?? null;

  return (
    <div className={wrapperCls}>
      {title && <h3 className="text-xs sm:text-sm font-bold tracking-tight">{title}</h3>}

      <div className="flex flex-col sm:flex-row items-center gap-4 my-auto">
        <div className={`relative shrink-0 ${compact ? 'w-36 h-36' : 'w-44 h-44'}`}>
          <svg viewBox="0 0 180 180" className="w-full h-full">
            <circle
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="24"
              className="text-slate-100 dark:text-slate-800"
            />
            <g transform="rotate(-90 90 90)">
              {slices.map((slice) => {
                const rawLen = (slice.amount / total) * circumference;
                const dashLen = slices.length > 1 ? Math.max(1, rawLen - 1.5) : rawLen;
                const dashOffset = -accumulatedLength;
                accumulatedLength += rawLen;
                const isActive = hoveredId === slice.id;

                return (
                  <circle
                    key={slice.id}
                    cx="90"
                    cy="90"
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={isActive ? 28 : 24}
                    strokeDasharray={`${dashLen} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-150 cursor-pointer"
                    onMouseEnter={() => setHoveredId(slice.id)}
                    onMouseLeave={() => setHoveredId(null)}
                  />
                );
              })}
            </g>
          </svg>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 max-w-[96px]">
              {activeSlice ? activeSlice.name : centerLabel}
            </span>
            <span className="text-xs sm:text-sm font-bold tabular-nums mt-0.5">
              {formatCompactMoney(activeSlice ? activeSlice.amount : total)}
            </span>
            {activeSlice && (
              <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                {formatPercent(activeSlice.sharePercent)}
              </span>
            )}
          </div>
        </div>

        <div className="w-full flex-1 space-y-1">
          {slices.map((slice) => {
            const isActive = hoveredId === slice.id;

            return (
              <div
                key={slice.id}
                onMouseEnter={() => setHoveredId(slice.id)}
                onMouseLeave={() => setHoveredId(null)}
                className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-xs transition cursor-pointer ${
                  isActive
                    ? 'bg-slate-200/70 dark:bg-slate-800'
                    : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="truncate font-medium">{slice.name}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className="text-slate-600 dark:text-slate-300">
                    {formatMoney(slice.amount)}
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 w-11 text-right">
                    {formatPercent(slice.sharePercent)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. СРАВНЕНИЕ «ПЛАН ПРОТИВ ФАКТА» (СТРОГО СИНИЙ И КРАСНЫЙ ЦВЕТА, БЕЗ СКРОЛЛА)
 * ========================================================================== */

export interface PlanFactBarItem {
  categoryId: string;
  name: string;
  plan: Kopecks;
  fact: Kopecks;
  diff: Kopecks;
  diffPercent: number | null;
}

export interface PlanFactBarChartProps {
  categories: ReadonlyArray<PlanFactBarItem>;
  title?: string;
  isIncome?: boolean;
  bare?: boolean;
}

export function PlanFactBarChart({
  categories,
  title = 'План против факта',
  isIncome = false,
  bare = false,
}: PlanFactBarChartProps) {
  const active = categories.filter((c) => c.plan > 0 || c.fact > 0);
  const wrapperCls = bare
    ? 'flex flex-col h-full space-y-3'
    : 'glass-card rounded-2xl p-4 flex flex-col h-full space-y-3';

  if (active.length === 0) {
    return (
      <div
        className={`${
          bare ? '' : 'glass-card rounded-2xl p-5'
        } flex flex-col justify-center items-center text-center h-full min-h-[180px]`}
      >
        {title && (
          <div className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">
            {title}
          </div>
        )}
        <p className="text-xs text-slate-400 mt-1">
          Нет заполненных категорий для сравнения плана и факта.
        </p>
      </div>
    );
  }

  const maxAmount = Math.max(100, ...active.flatMap((c) => [c.plan, c.fact]));

  return (
    <div className={wrapperCls}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {title && <h3 className="text-xs sm:text-sm font-bold tracking-tight">{title}</h3>}
        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 ml-auto">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-300 dark:bg-slate-600" /> План
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-600" />{' '}
            {isIncome ? 'Выполнен' : 'В плане'}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-500" />{' '}
            {isIncome ? 'Ниже плана' : 'Перерасход'}
          </span>
        </div>
      </div>

      <div className="space-y-2.5">
        {active.map((cat) => {
          const cleanName = cat.name.replace(/^\d+\.\s*/, '');
          const planWidth = Math.max(0, (cat.plan / maxAmount) * 100);
          const factWidth = Math.max(0, (cat.fact / maxAmount) * 100);
          const isAlert = isIncome
            ? cat.plan > 0 && cat.fact < cat.plan
            : cat.plan > 0 && cat.fact > cat.plan;
          const factColor = isAlert ? '#ef4444' : '#2563eb';

          return (
            <div key={cat.categoryId} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium truncate">{cleanName}</span>
                <span className="tabular-nums text-slate-500 dark:text-slate-400 shrink-0 text-[11px]">
                  {formatMoney(cat.plan)} →{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {formatMoney(cat.fact)}
                  </strong>
                  {cat.diffPercent !== null && cat.diff !== 0 && (
                    <span
                      className={`ml-1.5 font-semibold ${
                        isAlert
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      ({formatPercent(cat.diffPercent, { signed: true })})
                    </span>
                  )}
                </span>
              </div>

              <svg viewBox="0 0 400 15" className="w-full h-3.5 overflow-visible">
                <rect
                  x="0"
                  y="1"
                  width={(planWidth / 100) * 400}
                  height="5.5"
                  rx="2.75"
                  className="fill-slate-300 dark:fill-slate-600"
                />
                <rect
                  x="0"
                  y="8"
                  width={(factWidth / 100) * 400}
                  height="6.5"
                  rx="3.25"
                  fill={factColor}
                />
              </svg>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. ШКАЛА ПРАВИЛА 50 / 30 / 20
 * ========================================================================== */

export interface Rule503020ChartProps {
  breakdown: Rule503020Breakdown;
  totalIncomeFact: Kopecks;
  compact?: boolean;
}

export function Rule503020Chart({
  breakdown,
  totalIncomeFact,
  compact = false,
}: Rule503020ChartProps) {
  return (
    <div className="glass-card rounded-2xl p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs sm:text-sm font-bold tracking-tight">
            Пропорция бюджета 50 / 30 / 20
          </h3>
          {!compact && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Эталон: ≤50% нужды и долги • ≤30% желания • ≥20% сбережения
            </p>
          )}
        </div>
        {totalIncomeFact <= 0 && (
          <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
            Укажите факт дохода
          </span>
        )}
      </div>

      <div className="space-y-1">
        <svg viewBox="0 0 500 24" className="w-full h-6">
          <rect
            x="0"
            y="4"
            width="500"
            height="14"
            rx="7"
            className="fill-slate-200/75 dark:fill-slate-800"
          />
          {breakdown.needsBarWidth > 0 && (
            <rect
              x="0"
              y="4"
              width={(breakdown.needsBarWidth / 100) * 500}
              height="14"
              fill="#0d9488"
            />
          )}
          {breakdown.wantsBarWidth > 0 && (
            <rect
              x={(breakdown.needsBarWidth / 100) * 500}
              y="4"
              width={(breakdown.wantsBarWidth / 100) * 500}
              height="14"
              fill="#f59e0b"
            />
          )}
          {breakdown.savingsBarWidth > 0 && (
            <rect
              x={((breakdown.needsBarWidth + breakdown.wantsBarWidth) / 100) * 500}
              y="4"
              width={(breakdown.savingsBarWidth / 100) * 500}
              height="14"
              fill="#8b5cf6"
            />
          )}
          <line
            x1="250"
            y1="1"
            x2="250"
            y2="22"
            stroke="#94a3b8"
            strokeWidth="1.5"
            strokeDasharray="3 2"
          />
          <line
            x1="400"
            y1="1"
            x2="400"
            y2="22"
            stroke="#94a3b8"
            strokeWidth="1.5"
            strokeDasharray="3 2"
          />
        </svg>
      </div>

      <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums">
        <div className="p-2 rounded-xl glass-inset">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="truncate">Нужды ≤50%</span>
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#0d9488' }} />
          </div>
          <div className="text-xs sm:text-sm font-bold mt-0.5">
            {formatPercent(breakdown.needsPercent)}
          </div>
          <div className="text-[10px] text-slate-500 truncate">
            {formatCompactMoney(breakdown.needsAmount)}
          </div>
        </div>

        <div className="p-2 rounded-xl glass-inset">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="truncate">Желания ≤30%</span>
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#f59e0b' }} />
          </div>
          <div className="text-xs sm:text-sm font-bold mt-0.5">
            {formatPercent(breakdown.wantsPercent)}
          </div>
          <div className="text-[10px] text-slate-500 truncate">
            {formatCompactMoney(breakdown.wantsAmount)}
          </div>
        </div>

        <div className="p-2 rounded-xl glass-inset">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="truncate">Копилка ≥20%</span>
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#8b5cf6' }} />
          </div>
          <div
            className={`text-xs sm:text-sm font-bold mt-0.5 ${
              breakdown.savingsAmount < 0 ? 'text-red-600 dark:text-red-400' : ''
            }`}
          >
            {formatPercent(breakdown.savingsPercent)}
          </div>
          <div className="text-[10px] text-slate-500 truncate">
            {formatSignedMoney(breakdown.savingsAmount)}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. ПОМЕСЯЧНЫЙ ГРАФИК ДОХОДОВ И РАСХОДОВ ЗА 2–24 МЕСЯЦА
 * ========================================================================== */

export interface TimelineCashflowChartProps {
  timeline: TimelineMonthPoint[];
  title?: string;
}

export function TimelineCashflowChart({
  timeline,
  title = 'Динамика доходов и расходов по месяцам',
}: TimelineCashflowChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (timeline.length === 0) return null;

  const width = 720;
  const height = 235;
  const padLeft = 72;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const values = timeline.flatMap((t) =>
    t.hasFactData ? [t.incomeFact, t.expenseFact] : [t.incomePlan, t.expensePlan]
  );
  const maxVal = Math.max(10_000, ...values);
  const slotW = plotW / timeline.length;
  const barW = Math.min(20, Math.max(4, slotW * 0.34));
  const labelStep = timeline.length > 16 ? 3 : timeline.length > 10 ? 2 : 1;

  const activePoint =
    activeIndex !== null ? timeline[activeIndex] ?? null : timeline[timeline.length - 1] ?? null;

  return (
    <div className="glass-card rounded-2xl p-4 flex flex-col justify-between h-full space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs sm:text-sm font-bold tracking-tight">{title}</h3>
          {activePoint && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              <strong>{activePoint.labelLong}</strong>
              {!activePoint.hasFactData && ' (план)'}:{' '}
              <span className="text-blue-600 dark:text-blue-400 font-semibold">
                +{formatMoney(activePoint.hasFactData ? activePoint.incomeFact : activePoint.incomePlan)}
              </span>{' '}
              /{' '}
              <span className="text-red-600 dark:text-red-400 font-semibold">
                −{formatMoney(activePoint.hasFactData ? activePoint.expenseFact : activePoint.expensePlan)}
              </span>{' '}
              ({' '}
              <strong>
                {formatSignedMoney(activePoint.hasFactData ? activePoint.netFact : activePoint.netPlan)}
              </strong>
              )
            </p>
          )}
        </div>

        <div className="flex items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-600" /> Доходы
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-500" /> Расходы
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none">
        {[0, 0.33, 0.66, 1].map((ratio) => {
          const y = padTop + plotH * (1 - ratio);
          const val = Math.round(maxVal * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                strokeDasharray="3 3"
                className="text-slate-200 dark:text-slate-800"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px]"
              >
                {val === 0 ? '0' : formatCompactMoney(val)}
              </text>
            </g>
          );
        })}

        {timeline.map((pt, idx) => {
          const cx = padLeft + idx * slotW + slotW / 2;
          const inc = pt.hasFactData ? pt.incomeFact : pt.incomePlan;
          const exp = pt.hasFactData ? pt.expenseFact : pt.expensePlan;
          const incH = Math.max(0, (inc / maxVal) * plotH);
          const expH = Math.max(0, (exp / maxVal) * plotH);
          const isPlanOnly = !pt.hasFactData && (inc > 0 || exp > 0);
          const isHovered = activeIndex === idx;

          return (
            <g
              key={pt.monthKey}
              onMouseEnter={() => setActiveIndex(idx)}
              onMouseLeave={() => setActiveIndex(null)}
              className="cursor-pointer"
            >
              <rect
                x={padLeft + idx * slotW}
                y={padTop}
                width={slotW}
                height={plotH}
                fill={isHovered ? 'rgba(37, 99, 235, 0.07)' : 'transparent'}
                rx="4"
              />
              <rect
                x={cx - barW - 1}
                y={padTop + plotH - incH}
                width={barW}
                height={incH}
                rx="2.5"
                fill="#2563eb"
                fillOpacity={isPlanOnly ? 0.38 : 0.95}
              />
              <rect
                x={cx + 1}
                y={padTop + plotH - expH}
                width={barW}
                height={expH}
                rx="2.5"
                fill="#ef4444"
                fillOpacity={isPlanOnly ? 0.38 : 0.9}
              />

              {(idx % labelStep === 0 || idx === timeline.length - 1) && (
                <text
                  x={cx}
                  y={height - 10}
                  textAnchor="middle"
                  className={`text-[10px] ${
                    isHovered
                      ? 'fill-blue-600 dark:fill-blue-400 font-bold'
                      : 'fill-slate-500 dark:fill-slate-400'
                  }`}
                >
                  {pt.labelShort}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ============================================================================
 * 5. КРИВАЯ РОСТА СКВОЗНОЙ КОПИЛКИ НАКОПЛЕНИЙ ЗА 2–24 МЕСЯЦА
 * ========================================================================== */

export interface ReserveGrowthChartProps {
  timeline: TimelineMonthPoint[];
  reserveStart: Kopecks;
  title?: string;
}

export function ReserveGrowthChart({
  timeline,
  reserveStart,
  title = 'Динамика накопленного резерва (Копилка)',
}: ReserveGrowthChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (timeline.length === 0) return null;

  const points = [
    { labelShort: 'Старт', labelLong: 'Начальный резерв', value: reserveStart },
    ...timeline.map((t) => ({
      labelShort: t.labelShort,
      labelLong: t.labelLong,
      value: t.closingReserve,
    })),
  ];

  const width = 720;
  const height = 235;
  const padLeft = 74;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const rawValues = points.map((p) => p.value);
  const minVal = Math.min(0, ...rawValues);
  const maxVal = Math.max(10_000, ...rawValues);
  const span = Math.max(10_000, maxVal - minVal);

  const xFor = (idx: number) => padLeft + (idx / Math.max(1, points.length - 1)) * plotW;
  const yFor = (val: Kopecks) => padTop + plotH - ((val - minVal) / span) * plotH;
  const zeroY = yFor(0);

  const lineCoords = points.map((p, i) => `${xFor(i).toFixed(1)},${yFor(p.value).toFixed(1)}`);
  const polylinePoints = lineCoords.join(' ');
  const areaPath = `M ${xFor(0).toFixed(1)},${zeroY.toFixed(1)} L ${lineCoords.join(' L ')} L ${xFor(
    points.length - 1
  ).toFixed(1)},${zeroY.toFixed(1)} Z`;

  const lastPoint = points[points.length - 1] ?? points[0];
  const delta = (lastPoint?.value ?? reserveStart) - reserveStart;
  const selected = hoveredIdx !== null ? points[hoveredIdx] ?? lastPoint : lastPoint;
  const labelStep = points.length > 17 ? 3 : points.length > 11 ? 2 : 1;

  return (
    <div className="glass-card rounded-2xl p-4 flex flex-col justify-between h-full space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs sm:text-sm font-bold tracking-tight">{title}</h3>
          {selected && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {selected.labelLong}:{' '}
              <strong className="text-slate-900 dark:text-white">
                {formatMoney(selected.value)}
              </strong>
            </p>
          )}
        </div>

        <span
          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full tabular-nums ${
            delta >= 0
              ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300'
          }`}
        >
          {formatSignedMoney(delta)}
        </span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none">
        <defs>
          <linearGradient id="rhtuReserveFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((ratio) => {
          const val = Math.round(minVal + span * ratio);
          const y = yFor(val);
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                strokeDasharray="3 3"
                className="text-slate-200 dark:text-slate-800"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px]"
              >
                {formatCompactMoney(val)}
              </text>
            </g>
          );
        })}

        {minVal < 0 && (
          <line
            x1={padLeft}
            y1={zeroY}
            x2={width - padRight}
            y2={zeroY}
            stroke="#ef4444"
            strokeWidth="1"
            strokeDasharray="4 2"
          />
        )}

        <path d={areaPath} fill="url(#rhtuReserveFill)" />
        <polyline
          fill="none"
          stroke="#2563eb"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polylinePoints}
        />

        {points.map((pt, idx) => {
          const cx = xFor(idx);
          const cy = yFor(pt.value);
          const isHovered = hoveredIdx === idx;

          return (
            <g
              key={`${pt.labelShort}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 5.5 : 3.5}
                fill={pt.value >= 0 ? '#2563eb' : '#ef4444'}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              {(idx % labelStep === 0 || idx === points.length - 1) && (
                <text
                  x={cx}
                  y={height - 10}
                  textAnchor="middle"
                  className={`text-[10px] ${
                    isHovered
                      ? 'fill-blue-600 dark:fill-blue-400 font-bold'
                      : 'fill-slate-500 dark:fill-slate-400'
                  }`}
                >
                  {pt.labelShort}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}