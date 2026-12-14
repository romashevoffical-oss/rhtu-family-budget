import { formatCushionMonths, formatMoney, formatPercent, safePercent } from './money';
import type {
  BudgetCategory,
  ExpenseEconomicGroup,
  FlowType,
  IncomeSourceGroup,
  Kopecks,
  MonthBudget,
  StressTestConfig,
} from './types';

export type DtiStatus = 'normal' | 'warning' | 'critical';
export type InsightLevel = 'positive' | 'info' | 'warning' | 'critical';

export interface CategorySummary {
  categoryId: string;
  name: string;
  flow: FlowType;
  incomeGroup?: IncomeSourceGroup;
  expenseGroup?: ExpenseEconomicGroup;
  plan: Kopecks;
  fact: Kopecks;
  /** Разница Факт − План (в копейках) */
  diff: Kopecks;
  /** Процент отклонения от плана (null, если План = 0) */
  diffPercent: number | null;
  shareOfTotalPlanPercent: number;
  shareOfTotalFactPercent: number;
  activeItemsCount: number;
}

export interface GroupPair {
  plan: Kopecks;
  fact: Kopecks;
}

export interface Rule503020Breakdown {
  /** Базовые нужды: обязательные расходы + кредиты (цель <= 50%) */
  needsAmount: Kopecks;
  needsPercent: number;
  /** Желания и комфорт (цель <= 30%) */
  wantsAmount: Kopecks;
  wantsPercent: number;
  /** Сбережения: чистый остаток (цель >= 20%, может быть < 0 при дефиците) */
  savingsAmount: Kopecks;
  savingsPercent: number;
  /** Нормализованные ширины сегментов (0..100%) для SVG/CSS-шкалы без переполнения */
  needsBarWidth: number;
  wantsBarWidth: number;
  savingsBarWidth: number;
}

export interface MonthMetrics {
  incomeCategories: CategorySummary[];
  expenseCategories: CategorySummary[];
  totalIncomePlan: Kopecks;
  totalIncomeFact: Kopecks;
  totalIncomeDiff: Kopecks;
  totalIncomeDiffPercent: number | null;
  totalExpensePlan: Kopecks;
  totalExpenseFact: Kopecks;
  totalExpenseDiff: Kopecks;
  totalExpenseDiffPercent: number | null;
  netPlan: Kopecks;
  netFact: Kopecks;
  incomeByGroup: Record<IncomeSourceGroup, GroupPair>;
  expenseByGroup: Record<ExpenseEconomicGroup, GroupPair>;
  /** Обязательные расходы + платежи по кредитам */
  essentialExpensePlan: Kopecks;
  essentialExpenseFact: Kopecks;
  /** Среднедушевой доход (по факту и по плану) */
  perCapitaIncomeFact: Kopecks;
  perCapitaIncomePlan: Kopecks;
  /** Норма сбережений (%) */
  savingsRateFactPercent: number;
  savingsRatePlanPercent: number;
  /** Показатель долговой нагрузки — ПДН (%) */
  dtiFactPercent: number;
  dtiPlanPercent: number;
  dtiStatus: DtiStatus;
  /** Финансовая подушка безопасности в месяцах (null, если обязательные траты = 0) */
  safetyCushionMonths: number | null;
  rule503020: Rule503020Breakdown;
}

export interface StressTestResult {
  /** На какой базе построен стресс-тест ('fact', либо 'plan' если факт ещё пуст) */
  basis: 'fact' | 'plan';
  baseIncome: Kopecks;
  lostAdditionalIncome: Kopecks;
  stressedIncome: Kopecks;
  baseExpense: Kopecks;
  inflationIncrease: Kopecks;
  stressedMonthlyExpense: Kopecks;
  /** Ежемесячный баланс в стрессовом режиме (без учёта разового шока) */
  stressedMonthlyNet: Kopecks;
  /** Баланс первого месяца с учётом разового непредвиденного расхода */
  firstMonthNetWithShock: Kopecks;
  /** Остаток резерва сразу после оплаты непредвиденного расхода */
  reserveAfterShock: Kopecks;
  /** Через сколько месяцев исчерпается подушка (null — подушка не исчерпывается) */
  runwayMonths: number | null;
  isSustainable: boolean;
  /** Ежемесячный баланс при экстренном отказе от категории «Желания» (wants) */
  netIfCutWants: Kopecks;
}

export interface EconomicInsight {
  id: string;
  level: InsightLevel;
  title: string;
  description: string;
}

function calcDiffPercent(plan: Kopecks, fact: Kopecks): number | null {
  if (plan <= 0) return null;
  return Math.round(((fact - plan) / plan) * 1000) / 10;
}

function calcSavingsRate(income: Kopecks, expense: Kopecks): number {
  if (income <= 0) return expense > 0 ? -100 : 0;
  return Math.round(((income - expense) / income) * 1000) / 10;
}

export function classifyDtiStatus(dtiPercent: number): DtiStatus {
  if (dtiPercent > 50) return 'critical';
  if (dtiPercent > 30) return 'warning';
  return 'normal';
}

export function calculateCategorySummary(
  category: BudgetCategory,
  totalFlowPlan: Kopecks,
  totalFlowFact: Kopecks
): CategorySummary {
  let plan = 0;
  let fact = 0;
  let activeItemsCount = 0;

  for (const item of category.items) {
    plan += item.plan;
    fact += item.fact;
    if (item.plan > 0 || item.fact > 0) {
      activeItemsCount += 1;
    }
  }

  return {
    categoryId: category.id,
    name: category.name,
    flow: category.flow,
    incomeGroup: category.incomeGroup,
    expenseGroup: category.expenseGroup,
    plan,
    fact,
    diff: fact - plan,
    diffPercent: calcDiffPercent(plan, fact),
    shareOfTotalPlanPercent: safePercent(plan, totalFlowPlan),
    shareOfTotalFactPercent: safePercent(fact, totalFlowFact),
    activeItemsCount,
  };
}

/** Полный экономический расчёт одного месяца */
export function calculateMonthMetrics(
  budget: MonthBudget,
  options?: { currentReserve?: Kopecks; membersCount?: number }
): MonthMetrics {
  const currentReserve = options?.currentReserve ?? 0;
  const membersCount = Math.max(1, Math.trunc(options?.membersCount ?? 1));

  const incomeByGroup: Record<IncomeSourceGroup, GroupPair> = {
    primary: { plan: 0, fact: 0 },
    additional: { plan: 0, fact: 0 },
    social: { plan: 0, fact: 0 },
  };

  const expenseByGroup: Record<ExpenseEconomicGroup, GroupPair> = {
    mandatory: { plan: 0, fact: 0 },
    wants: { plan: 0, fact: 0 },
    debt: { plan: 0, fact: 0 },
  };

  let totalIncomePlan = 0;
  let totalIncomeFact = 0;
  for (const cat of budget.incomeCategories) {
    const group: IncomeSourceGroup = cat.incomeGroup ?? 'primary';
    for (const item of cat.items) {
      totalIncomePlan += item.plan;
      totalIncomeFact += item.fact;
      incomeByGroup[group].plan += item.plan;
      incomeByGroup[group].fact += item.fact;
    }
  }

  let totalExpensePlan = 0;
  let totalExpenseFact = 0;
  for (const cat of budget.expenseCategories) {
    const group: ExpenseEconomicGroup = cat.expenseGroup ?? 'mandatory';
    for (const item of cat.items) {
      totalExpensePlan += item.plan;
      totalExpenseFact += item.fact;
      expenseByGroup[group].plan += item.plan;
      expenseByGroup[group].fact += item.fact;
    }
  }

  const incomeCategories = budget.incomeCategories.map((cat) =>
    calculateCategorySummary(cat, totalIncomePlan, totalIncomeFact)
  );
  const expenseCategories = budget.expenseCategories.map((cat) =>
    calculateCategorySummary(cat, totalExpensePlan, totalExpenseFact)
  );

  const netPlan = totalIncomePlan - totalExpensePlan;
  const netFact = totalIncomeFact - totalExpenseFact;

  const essentialExpensePlan = expenseByGroup.mandatory.plan + expenseByGroup.debt.plan;
  const essentialExpenseFact = expenseByGroup.mandatory.fact + expenseByGroup.debt.fact;

  const perCapitaIncomeFact = Math.round(totalIncomeFact / membersCount);
  const perCapitaIncomePlan = Math.round(totalIncomePlan / membersCount);

  const savingsRateFactPercent = calcSavingsRate(totalIncomeFact, totalExpenseFact);
  const savingsRatePlanPercent = calcSavingsRate(totalIncomePlan, totalExpensePlan);

  const dtiFactPercent = safePercent(expenseByGroup.debt.fact, totalIncomeFact);
  const dtiPlanPercent = safePercent(expenseByGroup.debt.plan, totalIncomePlan);
  const dtiStatus = classifyDtiStatus(dtiFactPercent);

  const cushionDenominator =
    essentialExpenseFact > 0 ? essentialExpenseFact : essentialExpensePlan;
  const safetyCushionMonths =
    cushionDenominator > 0
      ? Math.round((Math.max(0, currentReserve) / cushionDenominator) * 10) / 10
      : null;

  const needsAmount = essentialExpenseFact;
  const wantsAmount = expenseByGroup.wants.fact;
  const savingsAmount = netFact;

  const needsPercent = safePercent(needsAmount, totalIncomeFact);
  const wantsPercent = safePercent(wantsAmount, totalIncomeFact);
  const savingsPercent =
    totalIncomeFact > 0 ? Math.round((savingsAmount / totalIncomeFact) * 1000) / 10 : 0;

  const positiveSavings = Math.max(0, savingsAmount);
  const visualTotal = needsAmount + wantsAmount + positiveSavings;
  const needsBarWidth = visualTotal > 0 ? safePercent(needsAmount, visualTotal) : 0;
  const wantsBarWidth = visualTotal > 0 ? safePercent(wantsAmount, visualTotal) : 0;
  const savingsBarWidth =
    visualTotal > 0 ? Math.max(0, Math.round((100 - needsBarWidth - wantsBarWidth) * 10) / 10) : 0;

  return {
    incomeCategories,
    expenseCategories,
    totalIncomePlan,
    totalIncomeFact,
    totalIncomeDiff: totalIncomeFact - totalIncomePlan,
    totalIncomeDiffPercent: calcDiffPercent(totalIncomePlan, totalIncomeFact),
    totalExpensePlan,
    totalExpenseFact,
    totalExpenseDiff: totalExpenseFact - totalExpensePlan,
    totalExpenseDiffPercent: calcDiffPercent(totalExpensePlan, totalExpenseFact),
    netPlan,
    netFact,
    incomeByGroup,
    expenseByGroup,
    essentialExpensePlan,
    essentialExpenseFact,
    perCapitaIncomeFact,
    perCapitaIncomePlan,
    savingsRateFactPercent,
    savingsRatePlanPercent,
    dtiFactPercent,
    dtiPlanPercent,
    dtiStatus,
    safetyCushionMonths,
    rule503020: {
      needsAmount,
      needsPercent,
      wantsAmount,
      wantsPercent,
      savingsAmount,
      savingsPercent,
      needsBarWidth,
      wantsBarWidth,
      savingsBarWidth,
    },
  };
}

/** Моделирование экономических шоков (инфляция, потеря подработки, разовый расход) */
export function calculateStressTest(
  metrics: MonthMetrics,
  config: StressTestConfig,
  currentReserve: Kopecks
): StressTestResult {
  const factEmpty = metrics.totalIncomeFact === 0 && metrics.totalExpenseFact === 0;
  const planFilled = metrics.totalIncomePlan > 0 || metrics.totalExpensePlan > 0;
  const basis: 'fact' | 'plan' = factEmpty && planFilled ? 'plan' : 'fact';
  const usePlan = basis === 'plan';

  const baseIncome = usePlan ? metrics.totalIncomePlan : metrics.totalIncomeFact;
  const baseExpense = usePlan ? metrics.totalExpensePlan : metrics.totalExpenseFact;
  const additionalIncome = usePlan
    ? metrics.incomeByGroup.additional.plan
    : metrics.incomeByGroup.additional.fact;
  const mandatoryExpense = usePlan
    ? metrics.expenseByGroup.mandatory.plan
    : metrics.expenseByGroup.mandatory.fact;
  const debtExpense = usePlan
    ? metrics.expenseByGroup.debt.plan
    : metrics.expenseByGroup.debt.fact;

  const lostAdditionalIncome = config.loseAdditionalIncome ? additionalIncome : 0;
  const stressedIncome = baseIncome - lostAdditionalIncome;

  const clampedInflation = Math.max(0, config.inflationPercent);
  const inflationIncrease = Math.round(mandatoryExpense * (clampedInflation / 100));
  const stressedMonthlyExpense = baseExpense + inflationIncrease;

  const stressedMonthlyNet = stressedIncome - stressedMonthlyExpense;
  const unexpected = Math.max(0, config.unexpectedExpense);
  const firstMonthNetWithShock = stressedMonthlyNet - unexpected;
  const reserveAfterShock = currentReserve - unexpected;

  let runwayMonths: number | null = null;
  let isSustainable = false;

  if (stressedMonthlyNet >= 0) {
    if (reserveAfterShock >= 0) {
      runwayMonths = null;
      isSustainable = true;
    } else {
      runwayMonths = 0;
      isSustainable = false;
    }
  } else {
    const monthlyDeficit = Math.abs(stressedMonthlyNet);
    if (reserveAfterShock <= 0) {
      runwayMonths = 0;
    } else {
      runwayMonths = Math.round((reserveAfterShock / monthlyDeficit) * 10) / 10;
    }
    isSustainable = false;
  }

  const netIfCutWants =
    stressedIncome - (mandatoryExpense + inflationIncrease + debtExpense);

  return {
    basis,
    baseIncome,
    lostAdditionalIncome,
    stressedIncome,
    baseExpense,
    inflationIncrease,
    stressedMonthlyExpense,
    stressedMonthlyNet,
    firstMonthNetWithShock,
    reserveAfterShock,
    runwayMonths,
    isSustainable,
    netIfCutWants,
  };
}

/** Автоматическое экономическое заключение по итогам расчёта месяца */
export function generateEconomicInsights(
  metrics: MonthMetrics,
  options?: { currentReserve?: Kopecks }
): EconomicInsight[] {
  const insights: EconomicInsight[] = [];

  if (metrics.totalIncomeFact === 0 && metrics.totalExpenseFact === 0) {
    insights.push({
      id: 'empty-fact',
      level: 'info',
      title: 'Фактические данные ещё не заполнены',
      description:
        metrics.totalIncomePlan > 0 || metrics.totalExpensePlan > 0
          ? `Плановый баланс составляет ${formatMoney(metrics.netPlan)}. Заполните колонку «Факт» для расчёта отклонений и экономических коэффициентов.`
          : 'Заполните статьи доходов и расходов, чтобы получить автоматическую оценку устойчивости бюджета.',
    });
    return insights;
  }

  // 1. Оценка чистого денежного потока и нормы сбережений
  if (metrics.netFact < 0) {
    insights.push({
      id: 'deficit',
      level: 'critical',
      title: `Дефицит бюджета: ${formatMoney(Math.abs(metrics.netFact))}`,
      description: `Фактические расходы превышают доходы (норма сбережений ${formatPercent(metrics.savingsRateFactPercent)}). Семья проедает накопления или наращивает долг.`,
    });
  } else if (metrics.savingsRateFactPercent < 10) {
    insights.push({
      id: 'low-savings',
      level: 'warning',
      title: `Низкая норма сбережений (${formatPercent(metrics.savingsRateFactPercent)})`,
      description: `Свободный остаток составляет ${formatMoney(metrics.netFact)}, что ниже рекомендуемого минимума 10–20% от дохода.`,
    });
  } else if (metrics.savingsRateFactPercent >= 20) {
    insights.push({
      id: 'strong-savings',
      level: 'positive',
      title: `Высокая норма сбережений (${formatPercent(metrics.savingsRateFactPercent)})`,
      description: `В копилку направляется ${formatMoney(metrics.netFact)} в месяц — бюджет соответствует или превосходит целевой ориентир 20%.`,
    });
  } else {
    insights.push({
      id: 'moderate-savings',
      level: 'positive',
      title: `Профицитный бюджет (+${formatMoney(metrics.netFact)})`,
      description: `Норма сбережений составляет ${formatPercent(metrics.savingsRateFactPercent)}. До целевых 20% не хватает ${formatMoney(Math.max(0, Math.round(metrics.totalIncomeFact * 0.2) - metrics.netFact))}.`,
    });
  }

  // 2. Оценка долговой нагрузки (ПДН)
  if (metrics.expenseByGroup.debt.fact === 0) {
    insights.push({
      id: 'zero-debt',
      level: 'positive',
      title: 'Отсутствует долговая нагрузка (ПДН 0%)',
      description: 'Бюджет свободен от кредитных обязательств, что повышает устойчивость к потере дохода.',
    });
  } else if (metrics.dtiStatus === 'critical') {
    insights.push({
      id: 'critical-dti',
      level: 'critical',
      title: `Критическая долговая нагрузка (ПДН ${formatPercent(metrics.dtiFactPercent)})`,
      description: `На обслуживание кредитов уходит более половины дохода (${formatMoney(metrics.expenseByGroup.debt.fact)}). Высокий риск кассового разрыва.`,
    });
  } else if (metrics.dtiStatus === 'warning') {
    insights.push({
      id: 'warning-dti',
      level: 'warning',
      title: `Повышенная долговая нагрузка (ПДН ${formatPercent(metrics.dtiFactPercent)})`,
      description: `Платежи по кредитам (${formatMoney(metrics.expenseByGroup.debt.fact)}) превышают безопасный порог 30%. Новые займы нежелательны.`,
    });
  } else {
    insights.push({
      id: 'normal-dti',
      level: 'info',
      title: `Умеренная долговая нагрузка (ПДН ${formatPercent(metrics.dtiFactPercent)})`,
      description: `Кредитные платежи (${formatMoney(metrics.expenseByGroup.debt.fact)}) находятся в пределах безопасной нормы до 30% дохода.`,
    });
  }

  // 3. Оценка финансовой подушки безопасности
  if (options?.currentReserve !== undefined && metrics.safetyCushionMonths !== null) {
    if (metrics.safetyCushionMonths < 1) {
      insights.push({
        id: 'low-cushion',
        level: 'critical',
        title: `Минимальный резерв (${formatCushionMonths(metrics.safetyCushionMonths)})`,
        description: 'Накопления покрывают менее 1 месяца обязательных расходов и кредитов. Приоритет — формирование резервного фонда на 3–6 месяцев.',
      });
    } else if (metrics.safetyCushionMonths < 3) {
      insights.push({
        id: 'building-cushion',
        level: 'warning',
        title: `Подушка безопасности ниже нормы (${formatCushionMonths(metrics.safetyCushionMonths)})`,
        description: `Резерва (${formatMoney(options.currentReserve)}) хватит на ${formatCushionMonths(metrics.safetyCushionMonths)} базовых трат при рекомендуемом стандарте 3–6 месяцев.`,
      });
    } else {
      insights.push({
        id: 'solid-cushion',
        level: 'positive',
        title: `Надёжная финансовая подушка (${formatCushionMonths(metrics.safetyCushionMonths)})`,
        description: `Резервный фонд (${formatMoney(options.currentReserve)}) полностью покрывает базовые расходы и кредиты на нормативный срок.`,
      });
    }
  }

  // 4. Дисциплина исполнения плана (План vs Факт)
  if (metrics.totalExpensePlan > 0 && metrics.totalExpenseDiff > 0) {
    const worstCat = [...metrics.expenseCategories]
      .filter((c) => c.diff > 0)
      .sort((a, b) => b.diff - a.diff)[0];

    const detail = worstCat
      ? ` Наибольшее превышение — в категории «${worstCat.name}» (+${formatMoney(worstCat.diff)}).`
      : '';

    insights.push({
      id: 'plan-overspend',
      level: 'warning',
      title: `Перерасход относительно плана на ${formatMoney(metrics.totalExpenseDiff)}`,
      description: `Фактические траты превысили плановые на ${formatPercent(metrics.totalExpenseDiffPercent ?? 0)}.${detail}`,
    });
  }

  // 5. Зависимость от нестабильного доп. заработка
  const addShare = safePercent(metrics.incomeByGroup.additional.fact, metrics.totalIncomeFact);
  if (addShare >= 25) {
    insights.push({
      id: 'additional-income-dependency',
      level: 'info',
      title: `Заметная доля доп. заработка (${formatPercent(addShare)})`,
      description:
        'Более четверти доходов формируется подработками. Проверьте бюджет через «Стресс-тест» на случай временной потери этих поступлений.',
    });
  }

  return insights;
}