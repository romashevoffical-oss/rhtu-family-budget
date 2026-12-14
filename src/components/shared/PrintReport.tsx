import type { PeriodAnalyticsResult } from '../../core/analytics';
import type {
  EconomicInsight,
  MonthMetrics,
  StressTestResult,
} from '../../core/calculator';
import {
  formatCushionMonths,
  formatMoney,
  formatPercent,
  formatSignedMoney,
} from '../../core/money';
import type {
  AppContour,
  BudgetCategory,
  Kopecks,
  MonthBudget,
  SeminarFamilyMeta,
  StressTestConfig,
} from '../../core/types';

export interface PrintReportProps {
  contour: AppContour;
  monthLabel: string;
  budget: MonthBudget;
  metrics: MonthMetrics;
  insights: EconomicInsight[];
  currentReserve: Kopecks;
  closingReserve?: Kopecks;
  family?: SeminarFamilyMeta;
  stressConfig?: StressTestConfig;
  stressResult?: StressTestResult;
  profileName?: string;
  periodAnalytics?: PeriodAnalyticsResult | null;
  previewOnScreen?: boolean;
}

function PrintBudgetTable({
  title,
  categories,
  totalPlan,
  totalFact,
  showDescriptions,
}: {
  title: string;
  categories: BudgetCategory[];
  totalPlan: Kopecks;
  totalFact: Kopecks;
  showDescriptions: boolean;
}) {
  const nonEmptyCategories = categories
    .map((cat) => ({
      ...cat,
      activeItems: cat.items.filter((i) => i.plan > 0 || i.fact > 0),
    }))
    .filter((cat) => cat.activeItems.length > 0);

  return (
    <div className="space-y-1.5 print-avoid-break">
      <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800 border-b border-slate-300 pb-1">
        {title}
      </h3>
      {nonEmptyCategories.length === 0 ? (
        <p className="text-xs text-slate-500 italic">Данные по статьям не заполнены (0 ₽).</p>
      ) : (
        <table className="w-full text-xs border-collapse tabular-nums">
          <thead>
            <tr className="border-b border-slate-300 text-slate-600">
              <th className="py-1.5 text-left font-semibold">Категория / Статья</th>
              <th className="py-1.5 text-right font-semibold w-28">План</th>
              <th className="py-1.5 text-right font-semibold w-28">Факт</th>
              <th className="py-1.5 text-right font-semibold w-28">Отклонение</th>
            </tr>
          </thead>
          <tbody>
            {nonEmptyCategories.map((cat) => {
              const catPlan = cat.activeItems.reduce((s, i) => s + i.plan, 0);
              const catFact = cat.activeItems.reduce((s, i) => s + i.fact, 0);
              const catDiff = catFact - catPlan;

              return (
                <FragmentRows
                  key={cat.id}
                  catName={cat.name}
                  catPlan={catPlan}
                  catFact={catFact}
                  catDiff={catDiff}
                  items={cat.activeItems}
                  showDescriptions={showDescriptions}
                />
              );
            })}
            <tr className="border-t-2 border-slate-400 font-bold text-slate-900 bg-slate-100">
              <td className="py-1.5 px-1">ИТОГО</td>
              <td className="py-1.5 text-right">{formatMoney(totalPlan)}</td>
              <td className="py-1.5 text-right">{formatMoney(totalFact)}</td>
              <td className="py-1.5 text-right">{formatSignedMoney(totalFact - totalPlan)}</td>
            </tr>
          </tbody>
        </table>
      )}
    </div>
  );
}

function FragmentRows({
  catName,
  catPlan,
  catFact,
  catDiff,
  items,
  showDescriptions,
}: {
  catName: string;
  catPlan: Kopecks;
  catFact: Kopecks;
  catDiff: Kopecks;
  items: BudgetCategory['items'];
  showDescriptions: boolean;
}) {
  return (
    <>
      <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-800">
        <td className="py-1 px-1">{catName}</td>
        <td className="py-1 text-right">{formatMoney(catPlan)}</td>
        <td className="py-1 text-right">{formatMoney(catFact)}</td>
        <td className="py-1 text-right">{formatSignedMoney(catDiff)}</td>
      </tr>
      {items.map((item) => (
        <tr key={item.id} className="border-t border-slate-100 text-slate-700">
          <td className="py-1 pl-4 pr-2">
            <div>{item.name}</div>
            {showDescriptions && item.description.trim() !== '' && (
              <div className="text-[10px] text-slate-500">{item.description}</div>
            )}
          </td>
          <td className="py-1 text-right">{formatMoney(item.plan)}</td>
          <td className="py-1 text-right">{formatMoney(item.fact)}</td>
          <td className="py-1 text-right">{formatSignedMoney(item.fact - item.plan)}</td>
        </tr>
      ))}
    </>
  );
}

export function PrintReport({
  contour,
  monthLabel,
  budget,
  metrics,
  insights,
  currentReserve,
  closingReserve,
  family,
  stressConfig,
  stressResult,
  profileName,
  periodAnalytics,
  previewOnScreen = false,
}: PrintReportProps) {
  const effectiveClosing = closingReserve ?? currentReserve + metrics.netFact;
  const generatedDate = new Date().toLocaleDateString('ru-RU');

  return (
    <div
      className={`${
        previewOnScreen ? 'block' : 'print-only'
      } bg-white text-slate-900 p-6 rounded-2xl border border-slate-200 space-y-5`}
    >
      {/* Заголовок документа */}
      <div className="border-b-2 border-blue-700 pb-3 flex items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
            {contour === 'seminar'
              ? 'Практикум по экономике • РХТУ им. Д. И. Менделеева'
              : 'Персональный финансовый отчёт'}
          </div>
          <h1 className="text-xl font-bold mt-0.5">
            {contour === 'seminar' && family
              ? `Расчёт семейного бюджета: ${family.familyName}`
              : `Отчёт по бюджету: ${profileName ?? 'Мой профиль'}`}
          </h1>
        </div>
        <div className="text-right text-xs text-slate-600 tabular-nums shrink-0">
          <div className="font-semibold text-slate-900">Период: {monthLabel}</div>
          <div>Дата формирования: {generatedDate}</div>
        </div>
      </div>

      {/* Паспорт учебной семьи (Контур 1) */}
      {contour === 'seminar' && family && (
        <div className="p-3.5 rounded-xl border border-slate-300 bg-slate-50 space-y-2 print-avoid-break">
          <div className="grid grid-cols-4 gap-2 text-xs tabular-nums">
            <div>
              <span className="text-slate-500">Город:</span>{' '}
              <strong>{family.city || '—'}</strong>
            </div>
            <div>
              <span className="text-slate-500">Состав семьи:</span>{' '}
              <strong>{family.membersCount} чел.</strong>
            </div>
            <div>
              <span className="text-slate-500">Работающих:</span>{' '}
              <strong>{family.earnersCount} чел.</strong>
            </div>
            <div>
              <span className="text-slate-500">Стартовый резерв:</span>{' '}
              <strong>{formatMoney(family.initialReserve)}</strong>
            </div>
          </div>
          {family.description.trim() !== '' && (
            <div className="text-xs text-slate-700 border-t border-slate-200 pt-2 leading-relaxed">
              <strong>Описание семьи:</strong> {family.description}
            </div>
          )}
        </div>
      )}

      {/* Сводка ключевых показателей */}
      <div className="grid grid-cols-3 gap-2.5 text-xs tabular-nums print-avoid-break">
        <div className="p-2.5 rounded-lg border border-slate-300">
          <div className="text-slate-500">Доходы (План / Факт)</div>
          <div className="font-bold text-sm mt-0.5">
            {formatMoney(metrics.totalIncomePlan)} / {formatMoney(metrics.totalIncomeFact)}
          </div>
        </div>
        <div className="p-2.5 rounded-lg border border-slate-300">
          <div className="text-slate-500">Расходы (План / Факт)</div>
          <div className="font-bold text-sm mt-0.5">
            {formatMoney(metrics.totalExpensePlan)} / {formatMoney(metrics.totalExpenseFact)}
          </div>
        </div>
        <div className="p-2.5 rounded-lg border border-slate-300">
          <div className="text-slate-500">Свободный остаток (Норма сбер.)</div>
          <div className="font-bold text-sm mt-0.5">
            {formatSignedMoney(metrics.netFact)} ({formatPercent(metrics.savingsRateFactPercent)})
          </div>
        </div>
        <div className="p-2.5 rounded-lg border border-slate-300">
          <div className="text-slate-500">Долговая нагрузка (ПДН)</div>
          <div className="font-bold text-sm mt-0.5">
            {formatPercent(metrics.dtiFactPercent)} ({formatMoney(metrics.expenseByGroup.debt.fact)})
          </div>
        </div>
        <div className="p-2.5 rounded-lg border border-slate-300">
          <div className="text-slate-500">Финансовая подушка</div>
          <div className="font-bold text-sm mt-0.5">
            {formatCushionMonths(metrics.safetyCushionMonths)} (резерв {formatMoney(effectiveClosing)})
          </div>
        </div>
        <div className="p-2.5 rounded-lg border border-slate-300">
          <div className="text-slate-500">Пропорция 50 / 30 / 20</div>
          <div className="font-bold text-sm mt-0.5">
            {formatPercent(metrics.rule503020.needsPercent)} /{' '}
            {formatPercent(metrics.rule503020.wantsPercent)} /{' '}
            {formatPercent(metrics.rule503020.savingsPercent)}
          </div>
        </div>
      </div>

      {/* Детальные таблицы Доходов и Расходов */}
      <PrintBudgetTable
        title="1. Структура доходов"
        categories={budget.incomeCategories}
        totalPlan={metrics.totalIncomePlan}
        totalFact={metrics.totalIncomeFact}
        showDescriptions={contour === 'personal'}
      />

      <PrintBudgetTable
        title="2. Структура расходов"
        categories={budget.expenseCategories}
        totalPlan={metrics.totalExpensePlan}
        totalFact={metrics.totalExpenseFact}
        showDescriptions={contour === 'personal'}
      />

      {/* Сводка стресс-теста (Контур 1) */}
      {contour === 'seminar' && stressConfig && stressResult && (
        <div className="p-3.5 rounded-xl border border-slate-300 bg-slate-50 space-y-1.5 text-xs tabular-nums print-avoid-break">
          <div className="font-bold uppercase tracking-wide text-slate-800">
            3. Результаты стресс-теста устойчивости
          </div>
          <div>
            Сценарий: инфляция обязательных расходов <strong>+{stressConfig.inflationPercent}%</strong>,{' '}
            потеря доп. заработка:{' '}
            <strong>{stressConfig.loseAdditionalIncome ? 'Да' : 'Нет'}</strong>, разовый шок:{' '}
            <strong>{formatMoney(stressConfig.unexpectedExpense)}</strong>.
          </div>
          <div>
            Ежемесячный баланс в стрессе:{' '}
            <strong>{formatSignedMoney(stressResult.stressedMonthlyNet)}</strong> • Остаток резерва после
            шока: <strong>{formatMoney(stressResult.reserveAfterShock)}</strong> • Запас подушки:{' '}
            <strong>
              {stressResult.runwayMonths === null
                ? 'Устойчив (не исчерпывается)'
                : formatCushionMonths(stressResult.runwayMonths)}
            </strong>
            .
          </div>
        </div>
      )}

      {/* Сводка мульти-месячной аналитики (Контур 2) */}
      {contour === 'personal' && periodAnalytics && periodAnalytics.hasMinimumPeriod && (
        <div className="p-3.5 rounded-xl border border-slate-300 bg-slate-50 space-y-1.5 text-xs tabular-nums print-avoid-break">
          <div className="font-bold uppercase tracking-wide text-slate-800">
            3. Сводка за период ({periodAnalytics.startMonth} — {periodAnalytics.endMonth},{' '}
            {periodAnalytics.monthsInRange} мес.)
          </div>
          <div>
            Заработано за период: <strong>{formatMoney(periodAnalytics.totalIncomeFact)}</strong> •
            Потрачено: <strong>{formatMoney(periodAnalytics.totalExpenseFact)}</strong> • Чистый поток:{' '}
            <strong>{formatSignedMoney(periodAnalytics.totalNetFact)}</strong> • Изменение копилки:{' '}
            <strong>{formatSignedMoney(periodAnalytics.reserveDelta)}</strong>.
          </div>
        </div>
      )}

      {/* Автоматическое экономическое заключение */}
      {insights.length > 0 && (
        <div className="space-y-1.5 print-avoid-break">
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800 border-b border-slate-300 pb-1">
            Экономическое заключение
          </h3>
          <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700">
            {insights.map((ins) => (
              <li key={ins.id}>
                <strong>{ins.title}.</strong> {ins.description}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}