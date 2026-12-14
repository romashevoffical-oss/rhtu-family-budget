import {
  AlertTriangle,
  CheckCircle2,
  Info,
  OctagonAlert,
  PiggyBank,
  Scale,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Users,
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

  const dtiBadge =
    metrics.dtiStatus === 'critical'
      ? {
          label: 'Критично (>50%)',
          cls: 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300',
        }
      : metrics.dtiStatus === 'warning'
        ? {
            label: 'Повышенная (30–50%)',
            cls: 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300',
          }
        : {
            label: 'В норме (≤30%)',
            cls: 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300',
          };

  const cushionMonths = metrics.safetyCushionMonths;
  const cushionBadge =
    cushionMonths === null
      ? {
          label: 'Нет базовых трат',
          cls: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
        }
      : cushionMonths >= 3
        ? {
            label: 'Надёжная (≥3 мес.)',
            cls: 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300',
          }
        : cushionMonths >= 1
          ? {
              label: 'Ниже нормы (1–3 мес.)',
              cls: 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300',
            }
          : {
              label: 'Уязвимая (<1 мес.)',
              cls: 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300',
            };

  return (
    <div className="space-y-3.5">
      {/* 4 главные карточки потоков и копилки */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Доходы */}
        <div className="glass-panel rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium">Доходы (Факт)</span>
            <TrendingUp size={16} className="text-emerald-500" />
          </div>
          <div className="text-xl sm:text-2xl font-bold tabular-nums tracking-tight">
            {formatMoney(metrics.totalIncomeFact)}
          </div>
          <div className="flex items-center justify-between text-xs tabular-nums pt-0.5">
            <span className="text-slate-500 dark:text-slate-400">
              План: {formatMoney(metrics.totalIncomePlan)}
            </span>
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

        {/* Расходы */}
        <div className="glass-panel rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium">Расходы (Факт)</span>
            <TrendingDown size={16} className="text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-xl sm:text-2xl font-bold tabular-nums tracking-tight">
            {formatMoney(metrics.totalExpenseFact)}
          </div>
          <div className="flex items-center justify-between text-xs tabular-nums pt-0.5">
            <span className="text-slate-500 dark:text-slate-400">
              План: {formatMoney(metrics.totalExpensePlan)}
            </span>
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

        {/* Свободный остаток */}
        <div className="glass-panel rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium">Свободный остаток</span>
            <Wallet
              size={16}
              className={metrics.netFact >= 0 ? 'text-emerald-500' : 'text-rose-500'}
            />
          </div>
          <div
            className={`text-xl sm:text-2xl font-bold tabular-nums tracking-tight ${
              metrics.netFact > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : metrics.netFact < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : ''
            }`}
          >
            {formatSignedMoney(metrics.netFact)}
          </div>
          <div className="flex items-center justify-between text-xs tabular-nums pt-0.5">
            <span className="text-slate-500 dark:text-slate-400">
              План: {formatSignedMoney(metrics.netPlan)}
            </span>
            <span className="font-semibold text-blue-700 dark:text-blue-300">
              {formatPercent(metrics.savingsRateFactPercent)}
            </span>
          </div>
        </div>

        {/* 4-я карточка: Душевой доход (Семинар) или Сквозная копилка (Локальная) */}
        {contour === 'seminar' ? (
          <div className="glass-panel rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium">Среднедушевой доход</span>
              <Users size={16} className="text-blue-600 dark:text-blue-400" />
            </div>
            <div className="text-xl sm:text-2xl font-bold tabular-nums tracking-tight text-blue-700 dark:text-blue-300">
              {formatMoney(metrics.perCapitaIncomeFact)}
            </div>
            <div className="flex items-center justify-between text-xs tabular-nums pt-0.5">
              <span className="text-slate-500 dark:text-slate-400">
                Семья: {membersCount} чел.
              </span>
              <span className="text-slate-600 dark:text-slate-300 font-medium">
                Резерв: {formatMoney(currentReserve)}
              </span>
            </div>
          </div>
        ) : (
          <div className="glass-panel rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium">Копилка накоплений</span>
              <PiggyBank size={16} className="text-blue-600 dark:text-blue-400" />
            </div>
            <div className="text-xl sm:text-2xl font-bold tabular-nums tracking-tight text-blue-700 dark:text-blue-300">
              {formatMoney(effectiveClosingReserve)}
            </div>
            <div className="flex items-center justify-between text-xs tabular-nums pt-0.5">
              <span className="text-slate-500 dark:text-slate-400">
                На начало: {formatMoney(currentReserve)}
              </span>
              <span
                className={`font-semibold ${
                  metrics.netFact >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {formatSignedMoney(metrics.netFact)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 3 индикатора финансового здоровья */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* Норма сбережений */}
        <div className="glass-panel rounded-2xl p-3.5 px-4 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <PiggyBank size={14} className="text-blue-600" />
              <span>Норма сбережений (цель ≥20%)</span>
            </div>
            <div className="text-lg font-bold tabular-nums">
              {formatPercent(metrics.savingsRateFactPercent)}
            </div>
          </div>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
              metrics.savingsRateFactPercent >= 20
                ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                : metrics.savingsRateFactPercent >= 10
                  ? 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300'
                  : metrics.savingsRateFactPercent >= 0
                    ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                    : 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300'
            }`}
          >
            {metrics.savingsRateFactPercent >= 20
              ? 'Отлично'
              : metrics.savingsRateFactPercent >= 10
                ? 'Умеренно'
                : metrics.savingsRateFactPercent >= 0
                  ? 'Низкая'
                  : 'Дефицит'}
          </span>
        </div>

        {/* ПДН */}
        <div className="glass-panel rounded-2xl p-3.5 px-4 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Scale size={14} className="text-blue-600" />
              <span>Долговая нагрузка (ПДН)</span>
            </div>
            <div className="text-lg font-bold tabular-nums">
              {formatPercent(metrics.dtiFactPercent)}{' '}
              <span className="text-xs font-normal text-slate-500">
                ({formatMoney(metrics.expenseByGroup.debt.fact)})
              </span>
            </div>
          </div>
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${dtiBadge.cls}`}>
            {dtiBadge.label}
          </span>
        </div>

        {/* Финансовая подушка */}
        <div className="glass-panel rounded-2xl p-3.5 px-4 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-blue-600" />
              <span>Финансовая подушка (3–6 мес.)</span>
            </div>
            <div className="text-lg font-bold tabular-nums">
              {formatCushionMonths(metrics.safetyCushionMonths)}{' '}
              <span className="text-xs font-normal text-slate-500">
                (база {formatMoney(metrics.essentialExpenseFact)}/мес.)
              </span>
            </div>
          </div>
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${cushionBadge.cls}`}>
            {cushionBadge.label}
          </span>
        </div>
      </div>
    </div>
  );
}

export interface EconomicInsightsListProps {
  insights: EconomicInsight[];
  title?: string;
}

export function EconomicInsightsList({
  insights,
  title = 'Экономическое резюме и диагностика бюджета',
}: EconomicInsightsListProps) {
  if (insights.length === 0) return null;

  const getLevelConfig = (level: EconomicInsight['level']) => {
    switch (level) {
      case 'positive':
        return {
          icon: <CheckCircle2 size={17} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />,
          border: 'border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/25',
        };
      case 'warning':
        return {
          icon: <AlertTriangle size={17} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />,
          border: 'border-amber-200/80 dark:border-amber-800/60 bg-amber-50/50 dark:bg-amber-950/25',
        };
      case 'critical':
        return {
          icon: <OctagonAlert size={17} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />,
          border: 'border-rose-200/80 dark:border-rose-800/60 bg-rose-50/50 dark:bg-rose-950/25',
        };
      default:
        return {
          icon: <Info size={17} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />,
          border: 'border-blue-200/80 dark:border-blue-800/60 bg-blue-50/50 dark:bg-blue-950/25',
        };
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
      <h3 className="text-sm sm:text-base font-bold tracking-tight">{title}</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {insights.map((item) => {
          const cfg = getLevelConfig(item.level);
          return (
            <div
              key={item.id}
              className={`rounded-xl p-3 border flex items-start gap-2.5 ${cfg.border}`}
            >
              {cfg.icon}
              <div className="space-y-0.5 text-xs">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {item.title}
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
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