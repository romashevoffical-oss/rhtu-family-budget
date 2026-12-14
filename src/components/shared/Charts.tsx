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

export const CHART_PALETTE = [
  '#2563eb', // синий РХТУ
  '#0ea5e9', // голубой
  '#6366f1', // индиго
  '#10b981', // изумрудный
  '#f59e0b', // янтарный
  '#ec4899', // розовый
  '#8b5cf6', // фиолетовый
  '#14b8a6', // бирюзовый
  '#f43f5e', // коралловый
] as const;

export interface DonutSlice {
  id: string;
  name: string;
  amount: Kopecks;
  sharePercent: number;
}

/** Адаптер категорий месяца или периода в сегменты кольцевой диаграммы */
export function categoriesToDonutSlices(
  categories: ReadonlyArray<CategorySummary | AggregatedCategoryAnalytics>,
  usePlan = false
): DonutSlice[] {
  const raw = categories
    .map((c) => ({
      id: c.categoryId,
      name: c.name.replace(/^\d+\.\s*/, ''),
      amount: usePlan ? c.plan : c.fact,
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
 * 1. КОЛЬЦЕВАЯ ДИАГРАММА СТРУКТУРЫ ТРАТ
 * ========================================================================== */

export interface ExpenseDonutChartProps {
  slices: DonutSlice[];
  title?: string;
  centerLabel?: string;
  compact?: boolean;
}

export function ExpenseDonutChart({
  slices,
  title = 'Структура расходов по категориям',
  centerLabel = 'Всего трат',
  compact = false,
}: ExpenseDonutChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const total = slices.reduce((sum, s) => sum + s.amount, 0);

  if (slices.length === 0 || total <= 0) {
    return (
      <div className="glass-panel rounded-2xl p-5 flex flex-col justify-center items-center text-center min-h-[220px]">
        <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">{title}</div>
        <p className="text-xs text-slate-400 mt-1">
          Заполните суммы расходов, чтобы построить диаграмму структуры трат.
        </p>
      </div>
    );
  }

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  let accumulatedLength = 0;
  const activeSlice = slices.find((s) => s.id === hoveredId) ?? null;

  return (
    <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
      {title && <h3 className="text-sm sm:text-base font-bold tracking-tight">{title}</h3>}

      <div className="flex flex-col sm:flex-row items-center gap-5">
        <div className={`relative shrink-0 ${compact ? 'w-40 h-40' : 'w-48 h-48'}`}>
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
              {slices.map((slice, idx) => {
                const rawLen = (slice.amount / total) * circumference;
                const dashLen =
                  slices.length > 1 ? Math.max(1, rawLen - 1.5) : rawLen;
                const dashOffset = -accumulatedLength;
                accumulatedLength += rawLen;
                const isActive = hoveredId === slice.id;
                const color = CHART_PALETTE[idx % CHART_PALETTE.length];

                return (
                  <circle
                    key={slice.id}
                    cx="90"
                    cy="90"
                    r={radius}
                    fill="none"
                    stroke={color}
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

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 max-w-[110px]">
              {activeSlice ? activeSlice.name : centerLabel}
            </span>
            <span className="text-sm font-bold tabular-nums mt-0.5">
              {formatCompactMoney(activeSlice ? activeSlice.amount : total)}
            </span>
            {activeSlice && (
              <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                {formatPercent(activeSlice.sharePercent)}
              </span>
            )}
          </div>
        </div>

        {/* Легенда */}
        <div className="w-full flex-1 space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {slices.map((slice, idx) => {
            const color = CHART_PALETTE[idx % CHART_PALETTE.length];
            const isActive = hoveredId === slice.id;

            return (
              <div
                key={slice.id}
                onMouseEnter={() => setHoveredId(slice.id)}
                onMouseLeave={() => setHoveredId(null)}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs transition cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 dark:bg-slate-800'
                    : 'hover:bg-blue-50/50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: color }}
                  />
                  <span className="truncate font-medium">{slice.name}</span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                  <span className="text-slate-600 dark:text-slate-300">
                    {formatMoney(slice.amount)}
                  </span>
                  <span className="font-semibold text-blue-700 dark:text-blue-300 w-11 text-right">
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
 * 2. СРАВНЕНИЕ «ПЛАН VS ФАКТ» ПО КАТЕГОРИЯМ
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
}

export function PlanFactBarChart({
  categories,
  title = 'Исполнение бюджета: План vs Факт',
  isIncome = false,
}: PlanFactBarChartProps) {
  const active = categories.filter((c) => c.plan > 0 || c.fact > 0);

  if (active.length === 0) {
    return (
      <div className="glass-panel rounded-2xl p-5 flex flex-col justify-center items-center text-center min-h-[220px]">
        <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">{title}</div>
        <p className="text-xs text-slate-400 mt-1">
          Нет заполненных категорий для сравнения плановых и фактических показателей.
        </p>
      </div>
    );
  }

  const maxAmount = Math.max(100, ...active.flatMap((c) => [c.plan, c.fact]));

  return (
    <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm sm:text-base font-bold tracking-tight">{title}</h3>
        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-300 dark:bg-slate-600" /> План
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-600" /> В плане
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" /> Перерасход
          </span>
        </div>
      </div>

      <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
        {active.map((cat) => {
          const cleanName = cat.name.replace(/^\d+\.\s*/, '');
          const planWidth = Math.max(0, (cat.plan / maxAmount) * 100);
          const factWidth = Math.max(0, (cat.fact / maxAmount) * 100);
          const isAlert = isIncome ? cat.fact < cat.plan : cat.plan > 0 && cat.fact > cat.plan;
          const factColor = isAlert ? '#f43f5e' : '#2563eb';

          return (
            <div key={cat.categoryId} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium truncate">{cleanName}</span>
                <span className="tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                  {formatMoney(cat.plan)} →{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {formatMoney(cat.fact)}
                  </strong>
                  {cat.diffPercent !== null && cat.diff !== 0 && (
                    <span
                      className={`ml-1.5 font-semibold ${
                        isAlert
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      ({formatPercent(cat.diffPercent, { signed: true })})
                    </span>
                  )}
                </span>
              </div>

              <svg viewBox="0 0 400 18" className="w-full h-4 overflow-visible">
                <rect
                  x="0"
                  y="1"
                  width={(planWidth / 100) * 400}
                  height="6.5"
                  rx="3"
                  className="fill-slate-300 dark:fill-slate-600"
                />
                <rect
                  x="0"
                  y="9.5"
                  width={(factWidth / 100) * 400}
                  height="7.5"
                  rx="3.5"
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
}

export function Rule503020Chart({ breakdown, totalIncomeFact }: Rule503020ChartProps) {
  return (
    <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-bold tracking-tight">
            Баланс бюджета по модели 50 / 30 / 20
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Эталон: ≤50% базовые нужды и кредиты • ≤30% желания • ≥20% сбережения
          </p>
        </div>
        {totalIncomeFact <= 0 && (
          <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
            Укажите фактический доход
          </span>
        )}
      </div>

      {/* SVG-шкала с отсечками эталона 50% и 80% */}
      <div className="space-y-1">
        <svg viewBox="0 0 500 32" className="w-full h-8">
          <rect
            x="0"
            y="6"
            width="500"
            height="18"
            rx="9"
            className="fill-slate-100 dark:fill-slate-800"
          />
          {breakdown.needsBarWidth > 0 && (
            <rect
              x="0"
              y="6"
              width={(breakdown.needsBarWidth / 100) * 500}
              height="18"
              fill="#2563eb"
            />
          )}
          {breakdown.wantsBarWidth > 0 && (
            <rect
              x={(breakdown.needsBarWidth / 100) * 500}
              y="6"
              width={(breakdown.wantsBarWidth / 100) * 500}
              height="18"
              fill="#f59e0b"
            />
          )}
          {breakdown.savingsBarWidth > 0 && (
            <rect
              x={((breakdown.needsBarWidth + breakdown.wantsBarWidth) / 100) * 500}
              y="6"
              width={(breakdown.savingsBarWidth / 100) * 500}
              height="18"
              fill="#10b981"
            />
          )}
          {/* Маркеры эталона 50% и 80% */}
          <line x1="250" y1="2" x2="250" y2="28" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="3 2" />
          <line x1="400" y1="2" x2="400" y2="28" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="3 2" />
        </svg>
        <div className="flex justify-between text-[10px] text-slate-400 tabular-nums px-0.5">
          <span>0%</span>
          <span>Эталон 50%</span>
          <span>Эталон 80%</span>
          <span>100%</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
        <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-slate-800/70 border border-blue-100 dark:border-slate-700">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span>Базовые нужды (≤50%)</span>
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
          </div>
          <div className="text-base font-bold mt-1">
            {formatPercent(breakdown.needsPercent)}{' '}
            <span className="text-xs font-normal text-slate-500">
              ({formatMoney(breakdown.needsAmount)})
            </span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-slate-800/70 border border-amber-100 dark:border-slate-700">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span>Желания и досуг (≤30%)</span>
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          </div>
          <div className="text-base font-bold mt-1">
            {formatPercent(breakdown.wantsPercent)}{' '}
            <span className="text-xs font-normal text-slate-500">
              ({formatMoney(breakdown.wantsAmount)})
            </span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-slate-800/70 border border-emerald-100 dark:border-slate-700">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span>Сбережения (≥20%)</span>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          </div>
          <div
            className={`text-base font-bold mt-1 ${
              breakdown.savingsAmount < 0 ? 'text-rose-600 dark:text-rose-400' : ''
            }`}
          >
            {formatPercent(breakdown.savingsPercent)}{' '}
            <span className="text-xs font-normal text-slate-500">
              ({formatSignedMoney(breakdown.savingsAmount)})
            </span>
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
  const height = 250;
  const padLeft = 72;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 36;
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
    <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-bold tracking-tight">{title}</h3>
          {activePoint && (
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <strong>{activePoint.labelLong}</strong>
              {!activePoint.hasFactData && ' (по плану)'}: доход{' '}
              <span className="text-blue-600 dark:text-blue-400 font-semibold">
                {formatMoney(
                  activePoint.hasFactData ? activePoint.incomeFact : activePoint.incomePlan
                )}
              </span>{' '}
              • расход{' '}
              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                {formatMoney(
                  activePoint.hasFactData ? activePoint.expenseFact : activePoint.expensePlan
                )}
              </span>{' '}
              • остаток{' '}
              <strong>
                {formatSignedMoney(
                  activePoint.hasFactData ? activePoint.netFact : activePoint.netPlan
                )}
              </strong>
            </p>
          )}
        </div>

        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-600" /> Доходы
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" /> Расходы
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
                fill="#f43f5e"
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
  const height = 230;
  const padLeft = 74;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 36;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const rawValues = points.map((p) => p.value);
  const minVal = Math.min(0, ...rawValues);
  const maxVal = Math.max(10_000, ...rawValues);
  const span = Math.max(10_000, maxVal - minVal);

  const xFor = (idx: number) =>
    padLeft + (idx / Math.max(1, points.length - 1)) * plotW;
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
    <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-bold tracking-tight">{title}</h3>
          {selected && (
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {selected.labelLong}:{' '}
              <strong className="text-slate-900 dark:text-white">
                {formatMoney(selected.value)}
              </strong>
            </p>
          )}
        </div>

        <span
          className={`text-xs font-semibold px-2.5 py-1 rounded-full tabular-nums ${
            delta >= 0
              ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300'
          }`}
        >
          За период: {formatSignedMoney(delta)}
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
            stroke="#f43f5e"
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
                fill={pt.value >= 0 ? '#2563eb' : '#f43f5e'}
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