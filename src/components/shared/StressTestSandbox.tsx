import { useState } from 'react';
import {
  AlertTriangle,
  RotateCcw,
  Scissors,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { MonthMetrics, StressTestResult } from '../../core/calculator';
import { rub } from '../../core/defaults';
import {
  formatCushionMonths,
  formatMoney,
  formatSignedMoney,
} from '../../core/money';
import type { Kopecks, StressTestConfig } from '../../core/types';
import { MoneyInput } from './MoneyInput';

export interface StressTestSandboxProps {
  metrics: MonthMetrics;
  config: StressTestConfig;
  result: StressTestResult;
  currentReserve: Kopecks;
  onChange: (next: StressTestConfig) => void;
}

const SHOCK_PRESETS_RUB = [0, 20_000, 50_000, 100_000] as const;

export function StressTestSandbox({
  metrics,
  config,
  result,
  currentReserve,
  onChange,
}: StressTestSandboxProps) {
  // Дополнительный локальный рычаг антикризисного сокращения категории «Желания» (0..100%)
  const [cutWantsPercent, setCutWantsPercent] = useState(0);

  const usePlan = result.basis === 'plan';
  const baseWants = usePlan
    ? metrics.expenseByGroup.wants.plan
    : metrics.expenseByGroup.wants.fact;

  const savedFromWants = Math.round(baseWants * (cutWantsPercent / 100));
  const adjustedExpense = Math.max(0, result.stressedMonthlyExpense - savedFromWants);
  const adjustedMonthlyNet = result.stressedIncome - adjustedExpense;

  const adjustedRunwayMonths =
    adjustedMonthlyNet >= 0
      ? result.reserveAfterShock >= 0
        ? null
        : 0
      : result.reserveAfterShock <= 0
        ? 0
        : Math.round((result.reserveAfterShock / Math.abs(adjustedMonthlyNet)) * 10) / 10;

  const adjustedSustainable = adjustedMonthlyNet >= 0 && result.reserveAfterShock >= 0;

  const maxBarVal = Math.max(
    10_000,
    result.baseIncome,
    result.baseExpense,
    result.stressedIncome,
    adjustedExpense
  );

  const handleReset = () => {
    setCutWantsPercent(0);
    onChange({
      inflationPercent: 10,
      loseAdditionalIncome: false,
      unexpectedExpense: rub(20_000),
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      {/* ЛЕВАЯ КОЛОНКА (5/12): Пульт моделирования «А что если?» */}
      <div className="lg:col-span-5 glass-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <ShieldAlert size={17} />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold tracking-tight">
                Сценарий «А что если?»
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Настройте шоки и антикризисные меры
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-inset text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-blue-400 cursor-pointer"
            title="Сбросить параметры сценария"
          >
            <RotateCcw size={12} />
            <span>Сброс</span>
          </button>
        </div>

        <div className="space-y-3">
          {/* 1. Инфляция обязательных расходов */}
          <div className="p-3 rounded-xl glass-inset space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Скачок цен на обязательные траты</span>
              <span className="font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                +{config.inflationPercent}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={30}
              step={1}
              value={config.inflationPercent}
              onChange={(e) =>
                onChange({ ...config, inflationPercent: Number(e.target.value) })
              }
              className="w-full accent-blue-600 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
              <span>0%</span>
              <span>Нагрузка: +{formatMoney(result.inflationIncrease)} / мес.</span>
              <span>30%</span>
            </div>
          </div>

          {/* 2. Потеря подработки */}
          <div className="p-3 rounded-xl glass-inset flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold">Потеря дополнительного заработка</div>
              <div className="text-[11px] text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
                Выпадает: −{formatMoney(result.lostAdditionalIncome)} / мес.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={config.loseAdditionalIncome}
              onClick={() =>
                onChange({
                  ...config,
                  loseAdditionalIncome: !config.loseAdditionalIncome,
                })
              }
              className={`relative w-11 h-6 rounded-full transition cursor-pointer shrink-0 ${
                config.loseAdditionalIncome
                  ? 'bg-rose-600'
                  : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow transform transition ${
                  config.loseAdditionalIncome ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* 3. Разовый внеплановый шок */}
          <div className="p-3 rounded-xl glass-inset space-y-2">
            <div className="text-xs font-semibold">
              Разовый внеплановый расход (ремонт, медицина)
            </div>
            <MoneyInput
              compact
              value={config.unexpectedExpense}
              ariaLabel="Сумма разового шока"
              onChange={(unexpectedExpense) =>
                onChange({ ...config, unexpectedExpense })
              }
            />
            <div className="flex flex-wrap gap-1.5">
              {SHOCK_PRESETS_RUB.map((presetRub) => {
                const kop = rub(presetRub);
                const isSelected = config.unexpectedExpense === kop;
                return (
                  <button
                    key={presetRub}
                    type="button"
                    onClick={() => onChange({ ...config, unexpectedExpense: kop })}
                    className={`px-2 py-0.5 rounded-md text-[11px] tabular-nums transition cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600 text-white font-semibold'
                        : 'bg-white/80 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 hover:bg-blue-50'
                    }`}
                  >
                    {presetRub === 0 ? 'Без шока' : `${presetRub / 1000} тыс. ₽`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Антикризисный рычаг: сокращение категории «Желания» */}
          <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/35 border border-blue-200/80 dark:border-blue-800/70 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold inline-flex items-center gap-1.5 text-blue-900 dark:text-blue-200">
                <Scissors size={13} className="text-blue-600" />
                <span>Урезать «Желания и досуг»</span>
              </span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                −{cutWantsPercent}% (+{formatMoney(savedFromWants)})
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={10}
              value={cutWantsPercent}
              onChange={(e) => setCutWantsPercent(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 tabular-nums">
              <span>Привычный досуг</span>
              <span>Всего желаний: {formatMoney(baseWants)}</span>
              <span>Полная экономия</span>
            </div>
          </div>
        </div>
      </div>

      {/* ПРАВАЯ КОЛОНКА (7/12): Живой ответ модели и сравнение База vs Стресс */}
      <div className="lg:col-span-7 glass-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold tracking-tight">
              Результат стресс-моделирования
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Сравнение текущего режима с выбранным стресс-сценарием
            </p>
          </div>
          {usePlan && (
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-semibold">
              База: колонка «План»
            </span>
          )}
        </div>

        {/* 4 ключевых индикатора стресса */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs tabular-nums">
          <div className="p-3.5 rounded-xl glass-inset space-y-1">
            <div className="text-slate-500 dark:text-slate-400">
              Ежемесячный баланс в сценарии
            </div>
            <div
              className={`text-lg sm:text-xl font-bold ${
                adjustedMonthlyNet >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatSignedMoney(adjustedMonthlyNet)} / мес.
            </div>
            <div className="text-[11px] text-slate-500">
              Доход {formatMoney(result.stressedIncome)} − Расход {formatMoney(adjustedExpense)}
            </div>
          </div>

          <div className="p-3.5 rounded-xl glass-inset space-y-1">
            <div className="text-slate-500 dark:text-slate-400">
              Остаток подушки после разового шока
            </div>
            <div
              className={`text-lg sm:text-xl font-bold ${
                result.reserveAfterShock >= 0
                  ? 'text-slate-900 dark:text-white'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatMoney(result.reserveAfterShock)}
            </div>
            <div className="text-[11px] text-slate-500">
              Из резерва {formatMoney(currentReserve)} вычтено {formatMoney(config.unexpectedExpense)}
            </div>
          </div>

          <div className="p-3.5 rounded-xl glass-inset space-y-1">
            <div className="text-slate-500 dark:text-slate-400">
              На сколько хватит резерва
            </div>
            <div className="text-base sm:text-lg font-bold flex items-center gap-1.5">
              {adjustedSustainable ? (
                <>
                  <ShieldCheck size={17} className="text-emerald-500 shrink-0" />
                  <span className="text-emerald-600 dark:text-emerald-400">
                    Резерв не проедается
                  </span>
                </>
              ) : adjustedRunwayMonths === 0 ? (
                <>
                  <AlertTriangle size={17} className="text-rose-500 shrink-0" />
                  <span className="text-rose-600 dark:text-rose-400">
                    Кассовый разрыв сразу
                  </span>
                </>
              ) : (
                <span className="text-amber-600 dark:text-amber-400">
                  Запас: {formatCushionMonths(adjustedRunwayMonths)}
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500">
              Итог 1-го мес. с шоком:{' '}
              {formatSignedMoney(adjustedMonthlyNet - config.unexpectedExpense)}
            </div>
          </div>

          <div className="p-3.5 rounded-xl glass-inset space-y-1">
            <div className="text-slate-500 dark:text-slate-400">
              Потенциал при 100% отказе от «Желаний»
            </div>
            <div
              className={`text-lg sm:text-xl font-bold ${
                result.netIfCutWants >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatSignedMoney(result.netIfCutWants)} / мес.
            </div>
            <div className="text-[11px] text-slate-500">
              Предельный антикризисный резерв потока
            </div>
          </div>
        </div>

        {/* Визуальное сравнение потоков: База vs Стресс-сценарий */}
        <div className="p-3.5 rounded-xl glass-inset space-y-3 tabular-nums">
          <div className="text-xs font-bold">Сравнение потоков: Сейчас vs Стресс</div>

          <div className="space-y-2 text-xs">
            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Доходы (База → Стресс)</span>
                <span>
                  {formatMoney(result.baseIncome)} →{' '}
                  <strong>{formatMoney(result.stressedIncome)}</strong>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500/70 rounded-full"
                    style={{ width: `${(result.baseIncome / maxBarVal) * 100}%` }}
                  />
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all"
                    style={{ width: `${(result.stressedIncome / maxBarVal) * 100}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Расходы (База → Стресс с экономией)</span>
                <span>
                  {formatMoney(result.baseExpense)} →{' '}
                  <strong className="text-rose-600 dark:text-rose-400">
                    {formatMoney(adjustedExpense)}
                  </strong>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full bg-blue-500/70 rounded-full"
                    style={{ width: `${(result.baseExpense / maxBarVal) * 100}%` }}
                  />
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full bg-rose-500 rounded-full transition-all"
                    style={{ width: `${(adjustedExpense / maxBarVal) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}