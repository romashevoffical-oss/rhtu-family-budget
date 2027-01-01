import {
  AlertTriangle,
  CheckCircle2,
  Info,
  OctagonAlert,
  PiggyBank,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { EconomicInsight, MonthMetrics } from '../../core/calculator';
import {
  formatCushionMonths,
  formatMoney,
  formatPercent,
  formatSignedMoney,
} from '../../core/money';
import type { AppContour, Kopecks } from '../../core/types';

export interface KpiCardsProps {
  metrics: MonthMetrics;
  contour: AppContour;
  currentReserve: Kopecks;
  closingReserve?: Kopecks;
  membersCount?: number;
}

export function KpiCards({
  metrics,
  contour,
  currentReserve,
  closingReserve,
  membersCount = 1,
}: KpiCardsProps) {
  const effectiveClosingReserve = closingReserve ?? currentReserve + metrics.netFact;

  const savingsBadgeCls =
    metrics.savingsRateFactPercent >= 20
      ? 'bg-emerald-100/90 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300'
      : metrics.savingsRateFactPercent >= 10
        ? 'bg-blue-100/90 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300'
        : metrics.savingsRateFactPercent >= 0
          ? 'bg-amber-100/90 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300'
          : 'bg-rose-100/90 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300';

  const dtiBadgeCls =
    metrics.dtiStatus === 'critical'
      ? 'bg-rose-100/90 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300'
      : metrics.dtiStatus === 'warning'
        ? 'bg-amber-100/90 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300'
        : 'bg-emerald-100/90 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {/* 1. Доходы */}
      <div className="glass-card rounded-2xl px-4 py-3 flex flex-col justify-between gap-1">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium">Заработали (Доход)</span>
          <TrendingUp size={15} className="text-emerald-500 shrink-0" />
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-lg sm:text-xl font-bold tabular-nums tracking-tight">
            {formatMoney(metrics.totalIncomeFact)}
          </span>
          {contour === 'seminar' && membersCount > 1 && (
            <span className="text-[11px] text-blue-700 dark:text-blue-300 font-medium tabular-nums">
              {formatMoney(metrics.perCapitaIncomeFact)}/чел.
            </span>
          )}
        </div>
        <div className="flex items-center justify-between text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
          <span>План: {formatMoney(metrics.totalIncomePlan)}</span>
          {metrics.totalIncomeDiff !== 0 && (
            <span
              className={`font-semibold ${
                metrics.totalIncomeDiff >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {formatSignedMoney(metrics.totalIncomeDiff)}
            </span>
          )}
        </div>
      </div>

      {/* 2. Расходы */}
      <div className="glass-card rounded-2xl px-4 py-3 flex flex-col justify-between gap-1">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium">Потратили (Расход)</span>
          <TrendingDown size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
        </div>
        <div className="text-lg sm:text-xl font-bold tabular-nums tracking-tight">
          {formatMoney(metrics.totalExpenseFact)}
        </div>
        <div className="flex items-center justify-between text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
          <span>План: {formatMoney(metrics.totalExpensePlan)}</span>
          {metrics.totalExpenseDiff !== 0 && (
            <span
              className={`font-semibold ${
                metrics.totalExpenseDiff > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {formatSignedMoney(metrics.totalExpenseDiff)}
            </span>
          )}
        </div>
      </div>

      {/* 3. Баланс (В накопления) + Норма сбережений */}
      <div className="glass-card rounded-2xl px-4 py-3 flex flex-col justify-between gap-1">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium">Баланс (Остаток)</span>
          <Wallet
            size={15}
            className={metrics.netFact >= 0 ? 'text-emerald-500' : 'text-rose-500'}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-lg sm:text-xl font-bold tabular-nums tracking-tight ${
              metrics.netFact > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : metrics.netFact < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : ''
            }`}
          >
            {formatSignedMoney(metrics.netFact)}
          </span>
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${savingsBadgeCls}`}
            title="Норма сбережений от фактического дохода (цель ≥ 20%)"
          >
            Норма {formatPercent(metrics.savingsRateFactPercent)}
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
          <span>По плану: {formatSignedMoney(metrics.netPlan)}</span>
          <span>Цель ≥20%</span>
        </div>
      </div>

      {/* 4. Копилка / Подушка безопасности + ПДН */}
      <div className="glass-card rounded-2xl px-4 py-3 flex flex-col justify-between gap-1">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium">
            {contour === 'personal' ? 'Копилка и подушка' : 'Подушка и ПДН'}
          </span>
          {contour === 'personal' ? (
            <PiggyBank size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
          ) : (
            <ShieldCheck size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
          )}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-lg sm:text-xl font-bold tabular-nums tracking-tight text-blue-700 dark:text-blue-300">
            {formatMoney(contour === 'personal' ? effectiveClosingReserve : currentReserve)}
          </span>
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${dtiBadgeCls}`}
            title="Показатель долговой нагрузки (доля кредитов в доходах, норма ≤ 30%)"
          >
            ПДН {formatPercent(metrics.dtiFactPercent)}
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
          <span>Запас: {formatCushionMonths(metrics.safetyCushionMonths)}</span>
          {contour === 'personal' ? (
            <span>Старт: {formatMoney(currentReserve)}</span>
          ) : (
            <span>Норма 3–6 мес.</span>
          )}
        </div>
      </div>
    </div>
  );
}

export interface EconomicInsightsListProps {
  insights: EconomicInsight[];
  title?: string;
  compact?: boolean;
}

export function EconomicInsightsList({
  insights,
  title = 'Экономическое резюме и диагностика',
  compact = false,
}: EconomicInsightsListProps) {
  if (insights.length === 0) return null;

  const getLevelConfig = (level: EconomicInsight['level']) => {
    switch (level) {
      case 'positive':
        return {
          icon: (
            <CheckCircle2
              size={15}
              className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
            />
          ),
          border:
            'border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/55 dark:bg-emerald-950/25',
        };
      case 'warning':
        return {
          icon: (
            <AlertTriangle
              size={15}
              className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
            />
          ),
          border:
            'border-amber-200/80 dark:border-amber-800/60 bg-amber-50/55 dark:bg-amber-950/25',
        };
      case 'critical':
        return {
          icon: (
            <OctagonAlert
              size={15}
              className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
            />
          ),
          border:
            'border-rose-200/80 dark:border-rose-800/60 bg-rose-50/55 dark:bg-rose-950/25',
        };
      default:
        return {
          icon: (
            <Info
              size={15}
              className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5"
            />
          ),
          border:
            'border-blue-200/80 dark:border-blue-800/60 bg-blue-50/55 dark:bg-blue-950/25',
        };
    }
  };

  return (
    <div className="glass-card rounded-2xl p-4 space-y-2.5">
      <h3 className="text-xs sm:text-sm font-bold tracking-tight text-slate-800 dark:text-slate-100">
        {title}
      </h3>
      <div className={compact ? 'space-y-2' : 'grid grid-cols-1 md:grid-cols-2 gap-2.5'}>
        {insights.map((item) => {
          const cfg = getLevelConfig(item.level);
          return (
            <div
              key={item.id}
              className={`rounded-xl p-2.5 border flex items-start gap-2 ${cfg.border}`}
            >
              {cfg.icon}
              <div className="space-y-0.5 text-xs min-w-0">
                <div className="font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  {item.title}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}