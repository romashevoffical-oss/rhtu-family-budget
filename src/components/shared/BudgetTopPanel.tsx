import type { ReactNode } from 'react';
import { PiggyBank, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import type { MonthMetrics } from '../../core/calculator';
import {
  formatMoney,
  formatPercent,
  formatSignedMoney,
} from '../../core/money';
import type { AppContour, Kopecks } from '../../core/types';

/** Ставит или обновляет в примечании отметку «Траты записаны до ДД.ММ» сегодняшним числом */
export function stampMonthNoteWithToday(currentNote: string): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const stamp = `Траты записаны до ${dd}.${mm}`;
  const trimmed = currentNote.trim();

  if (!trimmed) return stamp;
  if (/траты записаны до \d{2}\.\d{2}/i.test(trimmed)) {
    return trimmed.replace(/траты записаны до \d{2}\.\d{2}/i, stamp);
  }
  return `${stamp} • ${trimmed}`;
}

export interface BudgetTopPanelProps {
  contour: AppContour;
  monthLabel: string;
  metrics: MonthMetrics;
  openingReserve: Kopecks;
  closingReserve?: Kopecks;
  /** Левая половина: Паспорт семьи (Контур 1) или Примечание к месяцу (Контур 2) */
  leftSlot: ReactNode;
}

export function BudgetTopPanel({
  contour,
  monthLabel,
  metrics,
  openingReserve,
  closingReserve,
  leftSlot,
}: BudgetTopPanelProps) {
  const effectiveClosing = closingReserve ?? openingReserve + metrics.netFact;
  const netDiffFromPlan = metrics.netFact - metrics.netPlan;

  const savingsBadgeCls =
    metrics.savingsRateFactPercent >= 20
      ? 'bg-emerald-100/90 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300'
      : metrics.savingsRateFactPercent >= 10
        ? 'bg-blue-100/90 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300'
        : metrics.savingsRateFactPercent >= 0
          ? 'bg-amber-100/90 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300'
          : 'bg-rose-100/90 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300';

  return (
    <section className="glass-card rounded-2xl p-4 sm:p-5">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] gap-5 lg:gap-6 items-stretch">
        {/* ЛЕВАЯ ПОЛОВИНА (50%): Паспорт семьи (Веб) или Примечание месяца (Локальная) */}
        <div className="min-w-0 flex flex-col justify-between">{leftSlot}</div>

        {/* Центральный разделитель строго по оси колонок 50 / 50 */}
        <div
          aria-hidden="true"
          className="h-px lg:h-auto lg:w-px bg-slate-200/85 dark:bg-slate-800 self-stretch"
        />

        {/* ПРАВАЯ ПОЛОВИНА (50%): Сводка доходов/расходов и результат за месяц в копилку */}
        <div className="min-w-0 flex flex-col justify-between space-y-3 tabular-nums">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0">
                <Wallet size={15} />
              </div>
              <div>
                <h2 className="text-sm font-bold tracking-tight">
                  Сводка бюджета и результат месяца
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {monthLabel} • Живой пересчёт при вводе сумм
                </p>
              </div>
            </div>

            <span
              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${savingsBadgeCls}`}
              title="Доля сохранённого дохода за месяц (ориентир ≥ 20%)"
            >
              Норма сбережений {formatPercent(metrics.savingsRateFactPercent)}
            </span>
          </div>

          {/* Сравнение Доходов и Расходов */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl glass-inset space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Заработали (Доходы)</span>
                <TrendingUp size={14} className="text-emerald-500 shrink-0" />
              </div>
              <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {formatMoney(metrics.totalIncomeFact)}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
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

            <div className="p-3 rounded-xl glass-inset space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Потратили (Расходы)</span>
                <TrendingDown size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
              </div>
              <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {formatMoney(metrics.totalExpenseFact)}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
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
          </div>

          {/* Акцентный блок: Сколько отложилось в копилку за месяц */}
          <div
            className={`p-3.5 rounded-xl border space-y-2 ${
              metrics.netFact >= 0
                ? 'bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-200/80 dark:border-emerald-800/60'
                : 'bg-rose-50/60 dark:bg-rose-950/25 border-rose-200/80 dark:border-rose-800/60'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <PiggyBank
                    size={14}
                    className={
                      metrics.netFact >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }
                  />
                  <span>
                    {metrics.netFact >= 0
                      ? 'Отложилось в копилку за месяц'
                      : 'Изъято из копилки (дефицит месяца)'}
                  </span>
                </div>
                <div
                  className={`text-xl sm:text-2xl font-bold tracking-tight mt-0.5 ${
                    metrics.netFact > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : metrics.netFact < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {formatSignedMoney(metrics.netFact)}
                </div>
              </div>

              <div className="text-left sm:text-right">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {contour === 'personal' ? 'Копилка с учётом месяца' : 'Резерв семьи к концу месяца'}
                </div>
                <div className="text-sm sm:text-base font-bold text-blue-700 dark:text-blue-300 mt-0.5">
                  {formatMoney(openingReserve)} → {formatMoney(effectiveClosing)}
                </div>
              </div>
            </div>

            <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span>План в копилку: {formatSignedMoney(metrics.netPlan)}</span>
              {netDiffFromPlan !== 0 && (
                <span>
                  Отклонение от плана:{' '}
                  <strong
                    className={
                      netDiffFromPlan >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }
                  >
                    {formatSignedMoney(netDiffFromPlan)}
                  </strong>
                </span>
              )}
            </div>
          </div>

          <div className="hidden lg:block text-[11px] text-slate-400 dark:text-slate-500">
            Стрелки и <code>Enter</code> — переход по ячейкам как в Excel • <code>+</code> на сумме
            Факта — прибавить новый чек
          </div>
        </div>
      </div>
    </section>
  );
}