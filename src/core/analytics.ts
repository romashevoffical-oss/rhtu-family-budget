import { calculateMonthMetrics } from './calculator';
import {
  extractTemplateFromMonth,
  getCurrentMonthKey,
  instantiateMonthFromTemplate,
} from './defaults';
import { safePercent } from './money';
import type {
  ExpenseEconomicGroup,
  FlowType,
  IncomeSourceGroup,
  Kopecks,
  MonthBudget,
  MonthKey,
  PersonalProfile,
} from './types';

export const MIN_ANALYTICS_MONTHS = 2;
export const MAX_ANALYTICS_MONTHS = 24;

export type AnalyticsPresetMonths = 2 | 3 | 6 | 12 | 24;

const MONTH_NAMES_LONG = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
] as const;

const MONTH_NAMES_SHORT = [
  'Янв',
  'Фев',
  'Мар',
  'Апр',
  'Май',
  'Июн',
  'Июл',
  'Авг',
  'Сен',
  'Окт',
  'Ноя',
  'Дек',
] as const;

export function isValidMonthKey(key: string): key is MonthKey {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(key);
}

export function compareMonthKeys(a: MonthKey, b: MonthKey): number {
  return a.localeCompare(b);
}

function parseMonthKeyParts(key: MonthKey): { year: number; monthIndex: number } {
  const [yearStr, monthStr] = key.split('-');
  const year = Number.parseInt(yearStr ?? '2026', 10);
  const month = Number.parseInt(monthStr ?? '1', 10);
  return {
    year: Number.isFinite(year) ? year : 2026,
    monthIndex: Math.min(11, Math.max(0, (Number.isFinite(month) ? month : 1) - 1)),
  };
}

/** Сдвиг ключа YYYY-MM на заданное число месяцев вперёд или назад */
export function shiftMonthKey(key: MonthKey, deltaMonths: number): MonthKey {
  const { year, monthIndex } = parseMonthKeyParts(key);
  const totalMonths = year * 12 + monthIndex + Math.trunc(deltaMonths);
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = (((totalMonths % 12) + 12) % 12) + 1;
  return `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}`;
}

/** Форматирует YYYY-MM в "Декабрь 2026" или "Дек 26" */
export function formatMonthLabel(key: MonthKey, style: 'long' | 'short' = 'long'): string {
  const { year, monthIndex } = parseMonthKeyParts(key);
  if (style === 'short') {
    return `${MONTH_NAMES_SHORT[monthIndex]} ${String(year).slice(-2)}`;
  }
  return `${MONTH_NAMES_LONG[monthIndex]} ${year}`;
}

/** Возвращает отсортированный список существующих ключей месяцев профиля */
export function getSortedProfileMonthKeys(profile: PersonalProfile): MonthKey[] {
  return Object.keys(profile.months).filter(isValidMonthKey).sort(compareMonthKeys);
}

/** Определяет ключ следующего месяца после самого свежего месяца в профиле */
export function getNextMonthKey(profile: PersonalProfile): MonthKey {
  const keys = getSortedProfileMonthKeys(profile);
  const latest = keys[keys.length - 1] ?? profile.activeMonthKey ?? getCurrentMonthKey();
  return shiftMonthKey(latest, 1);
}

/** Строит непрерывный календарный массив ключей YYYY-MM между двумя датами (макс. 24 мес.) */
export function enumerateMonthRange(
  startKey: MonthKey,
  endKey: MonthKey,
  maxMonths = MAX_ANALYTICS_MONTHS
): MonthKey[] {
  const [from, to] = compareMonthKeys(startKey, endKey) <= 0 ? [startKey, endKey] : [endKey, startKey];
  const result: MonthKey[] = [];
  let cursor = from;

  while (compareMonthKeys(cursor, to) <= 0 && result.length < maxMonths) {
    result.push(cursor);
    cursor = shiftMonthKey(cursor, 1);
  }
  return result;
}

/* ============================================================================
 * ОПЕРАЦИИ ПРОФИЛЯ, ЖИВОЙ ШАБЛОН И СКВОЗНАЯ КОПИЛКА НАКОПЛЕНИЙ
 * ========================================================================== */

export interface ReserveSnapshot {
  monthKey: MonthKey;
  openingReserve: Kopecks;
  netPlan: Kopecks;
  netFact: Kopecks;
  closingReserve: Kopecks;
}

/**
 * Рассчитывает сквозную копилку накоплений хронологически по всем месяцам профиля.
 * Накопленный резерв на конец месяца M = initialReserve + сумма (Факт Доходов − Факт Расходов) до M включительно.
 */
export function calculateCumulativeReserves(
  profile: PersonalProfile
): Record<MonthKey, ReserveSnapshot> {
  const keys = getSortedProfileMonthKeys(profile);
  const snapshots: Record<MonthKey, ReserveSnapshot> = {};
  let runningReserve = profile.initialReserve;

  for (const key of keys) {
    const month = profile.months[key];
    if (!month) continue;

    const metrics = calculateMonthMetrics(month, { currentReserve: runningReserve });
    const openingReserve = runningReserve;
    const closingReserve = openingReserve + metrics.netFact;

    snapshots[key] = {
      monthKey: key,
      openingReserve,
      netPlan: metrics.netPlan,
      netFact: metrics.netFact,
      closingReserve,
    };
    runningReserve = closingReserve;
  }

  return snapshots;
}

/**
 * Обновляет конкретный месяц профиля.
 * Если autoSyncTemplate включён и редактируется актуальный (последний) месяц,
 * обновляет masterTemplate для будущих месяцев, НЕ затрагивая прошлые месяцы.
 */
export function updateProfileMonth(
  profile: PersonalProfile,
  updatedMonth: MonthBudget,
  options?: { forceSyncTemplate?: boolean }
): PersonalProfile {
  const stampedMonth: MonthBudget = {
    ...updatedMonth,
    updatedAt: new Date().toISOString(),
  };

  const nextMonths: Record<MonthKey, MonthBudget> = {
    ...profile.months,
    [stampedMonth.monthKey]: stampedMonth,
  };

  const sortedKeys = Object.keys(nextMonths).sort(compareMonthKeys);
  const latestKey = sortedKeys[sortedKeys.length - 1] ?? stampedMonth.monthKey;
  const isLatestMonth = compareMonthKeys(stampedMonth.monthKey, latestKey) >= 0;

  const shouldSync =
    options?.forceSyncTemplate === true || (profile.autoSyncTemplate && isLatestMonth);

  return {
    ...profile,
    months: nextMonths,
    masterTemplate: shouldSync
      ? extractTemplateFromMonth(stampedMonth)
      : profile.masterTemplate,
  };
}

/** Принудительно обновляет Живой шаблон из выбранного месяца */
export function syncMasterTemplateFromMonth(
  profile: PersonalProfile,
  sourceMonthKey: MonthKey
): PersonalProfile {
  const source = profile.months[sourceMonthKey];
  if (!source) return profile;
  return {
    ...profile,
    masterTemplate: extractTemplateFromMonth(source),
  };
}

/**
 * Создаёт новый месяц в профиле из masterTemplate (План переносится, Факт = 0).
 * Если месяц уже существует, просто переключает activeMonthKey на него.
 */
export function createNextMonthInProfile(
  profile: PersonalProfile,
  targetMonthKey?: MonthKey
): PersonalProfile {
  const nextKey =
    targetMonthKey && isValidMonthKey(targetMonthKey)
      ? targetMonthKey
      : getNextMonthKey(profile);

  if (profile.months[nextKey]) {
    return {
      ...profile,
      activeMonthKey: nextKey,
    };
  }

  const createdMonth = instantiateMonthFromTemplate(nextKey, profile.masterTemplate);
  return {
    ...profile,
    activeMonthKey: nextKey,
    months: {
      ...profile.months,
      [nextKey]: createdMonth,
    },
  };
}

/* ============================================================================
 * МУЛЬТИ-МЕСЯЧНАЯ АНАЛИТИКА ЗА ПЕРИОД (ОТ 2 ДО 24 МЕСЯЦЕВ)
 * ========================================================================== */

export interface TimelineMonthPoint {
  monthKey: MonthKey;
  labelShort: string;
  labelLong: string;
  exists: boolean;
  hasFactData: boolean;
  incomePlan: Kopecks;
  incomeFact: Kopecks;
  expensePlan: Kopecks;
  expenseFact: Kopecks;
  netPlan: Kopecks;
  netFact: Kopecks;
  closingReserve: Kopecks;
}

export interface AggregatedItemAnalytics {
  itemId: string;
  name: string;
  description: string;
  plan: Kopecks;
  fact: Kopecks;
  diff: Kopecks;
  diffPercent: number | null;
  avgMonthlyFact: Kopecks;
}

export interface AggregatedCategoryAnalytics {
  categoryId: string;
  name: string;
  flow: FlowType;
  incomeGroup?: IncomeSourceGroup;
  expenseGroup?: ExpenseEconomicGroup;
  plan: Kopecks;
  fact: Kopecks;
  diff: Kopecks;
  diffPercent: number | null;
  shareOfPeriodFactPercent: number;
  avgMonthlyFact: Kopecks;
  items: AggregatedItemAnalytics[];
}

export interface PeriodAnalyticsResult {
  startMonth: MonthKey;
  endMonth: MonthKey;
  monthsInRange: number;
  existingMonthsCount: number;
  filledFactMonthsCount: number;
  hasMinimumPeriod: boolean;
  timeline: TimelineMonthPoint[];
  totalIncomePlan: Kopecks;
  totalIncomeFact: Kopecks;
  totalExpensePlan: Kopecks;
  totalExpenseFact: Kopecks;
  totalNetPlan: Kopecks;
  totalNetFact: Kopecks;
  avgMonthlyIncomeFact: Kopecks;
  avgMonthlyExpenseFact: Kopecks;
  avgMonthlyNetFact: Kopecks;
  overallSavingsRatePercent: number;
  reserveStart: Kopecks;
  reserveEnd: Kopecks;
  reserveDelta: Kopecks;
  incomeCategories: AggregatedCategoryAnalytics[];
  expenseCategories: AggregatedCategoryAnalytics[];
  topExpenseCategories: AggregatedCategoryAnalytics[];
  overspentExpenseCategories: AggregatedCategoryAnalytics[];
}

/** Подбирает диапазон [startMonth, endMonth] под быстрый пресет (2 / 3 / 6 / 12 / 24 мес.) */
export function resolveAnalyticsPresetRange(
  profile: PersonalProfile,
  presetMonths: AnalyticsPresetMonths
): { startMonth: MonthKey; endMonth: MonthKey } {
  const sorted = getSortedProfileMonthKeys(profile);
  const endMonth = sorted[sorted.length - 1] ?? profile.activeMonthKey ?? getCurrentMonthKey();
  const clampedSpan = Math.min(MAX_ANALYTICS_MONTHS, Math.max(MIN_ANALYTICS_MONTHS, presetMonths));
  const startMonth = shiftMonthKey(endMonth, -(clampedSpan - 1));
  return { startMonth, endMonth };
}

/** Сквозная аналитика профиля за произвольный выбранный диапазон от 2 до 24 месяцев */
export function calculatePeriodAnalytics(
  profile: PersonalProfile,
  rawStartMonth: MonthKey,
  rawEndMonth: MonthKey
): PeriodAnalyticsResult {
  const ordered =
    compareMonthKeys(rawStartMonth, rawEndMonth) <= 0
      ? [rawStartMonth, rawEndMonth]
      : [rawEndMonth, rawStartMonth];

  const rangeKeys = enumerateMonthRange(ordered[0], ordered[1], MAX_ANALYTICS_MONTHS);
  const startMonth = rangeKeys[0] ?? getCurrentMonthKey();
  const endMonth = rangeKeys[rangeKeys.length - 1] ?? startMonth;

  // Считаем накопленный резерв до начала выбранного окна
  const allSortedKeys = getSortedProfileMonthKeys(profile);
  let runningReserve = profile.initialReserve;
  for (const key of allSortedKeys) {
    if (compareMonthKeys(key, startMonth) >= 0) break;
    const m = profile.months[key];
    if (m) {
      const mm = calculateMonthMetrics(m);
      runningReserve += mm.netFact;
    }
  }

  const reserveStart = runningReserve;
  const timeline: TimelineMonthPoint[] = [];

  let existingMonthsCount = 0;
  let filledFactMonthsCount = 0;
  let totalIncomePlan = 0;
  let totalIncomeFact = 0;
  let totalExpensePlan = 0;
  let totalExpenseFact = 0;

  interface MutableItemAcc {
    itemId: string;
    name: string;
    description: string;
    plan: Kopecks;
    fact: Kopecks;
  }

  interface MutableCatAcc {
    categoryId: string;
    name: string;
    flow: FlowType;
    incomeGroup?: IncomeSourceGroup;
    expenseGroup?: ExpenseEconomicGroup;
    plan: Kopecks;
    fact: Kopecks;
    itemsMap: Map<string, MutableItemAcc>;
  }

  const incomeCatMap = new Map<string, MutableCatAcc>();
  const expenseCatMap = new Map<string, MutableCatAcc>();

  const accumulateCategories = (
    categories: MonthBudget['incomeCategories'],
    targetMap: Map<string, MutableCatAcc>
  ) => {
    for (const cat of categories) {
      let catAcc = targetMap.get(cat.id);
      if (!catAcc) {
        catAcc = {
          categoryId: cat.id,
          name: cat.name,
          flow: cat.flow,
          incomeGroup: cat.incomeGroup,
          expenseGroup: cat.expenseGroup,
          plan: 0,
          fact: 0,
          itemsMap: new Map<string, MutableItemAcc>(),
        };
        targetMap.set(cat.id, catAcc);
      } else {
        catAcc.name = cat.name;
        catAcc.incomeGroup = cat.incomeGroup;
        catAcc.expenseGroup = cat.expenseGroup;
      }

      for (const item of cat.items) {
        catAcc.plan += item.plan;
        catAcc.fact += item.fact;

        let itemAcc = catAcc.itemsMap.get(item.id);
        if (!itemAcc) {
          itemAcc = {
            itemId: item.id,
            name: item.name,
            description: item.description,
            plan: item.plan,
            fact: item.fact,
          };
          catAcc.itemsMap.set(item.id, itemAcc);
        } else {
          itemAcc.name = item.name;
          if (item.description) itemAcc.description = item.description;
          itemAcc.plan += item.plan;
          itemAcc.fact += item.fact;
        }
      }
    }
  };

  for (const key of rangeKeys) {
    const month = profile.months[key];
    if (!month) {
      timeline.push({
        monthKey: key,
        labelShort: formatMonthLabel(key, 'short'),
        labelLong: formatMonthLabel(key, 'long'),
        exists: false,
        hasFactData: false,
        incomePlan: 0,
        incomeFact: 0,
        expensePlan: 0,
        expenseFact: 0,
        netPlan: 0,
        netFact: 0,
        closingReserve: runningReserve,
      });
      continue;
    }

    existingMonthsCount += 1;
    const mm = calculateMonthMetrics(month, { currentReserve: runningReserve });
    const hasFactData = mm.totalIncomeFact > 0 || mm.totalExpenseFact > 0;
    if (hasFactData) {
      filledFactMonthsCount += 1;
    }

    totalIncomePlan += mm.totalIncomePlan;
    totalIncomeFact += mm.totalIncomeFact;
    totalExpensePlan += mm.totalExpensePlan;
    totalExpenseFact += mm.totalExpenseFact;
    runningReserve += mm.netFact;

    accumulateCategories(month.incomeCategories, incomeCatMap);
    accumulateCategories(month.expenseCategories, expenseCatMap);

    timeline.push({
      monthKey: key,
      labelShort: formatMonthLabel(key, 'short'),
      labelLong: formatMonthLabel(key, 'long'),
      exists: true,
      hasFactData,
      incomePlan: mm.totalIncomePlan,
      incomeFact: mm.totalIncomeFact,
      expensePlan: mm.totalExpensePlan,
      expenseFact: mm.totalExpenseFact,
      netPlan: mm.netPlan,
      netFact: mm.netFact,
      closingReserve: runningReserve,
    });
  }

  const avgDivisor = Math.max(
    1,
    filledFactMonthsCount > 0 ? filledFactMonthsCount : existingMonthsCount
  );

  const finalizeCategories = (
    sourceMap: Map<string, MutableCatAcc>,
    periodTotalFact: Kopecks
  ): AggregatedCategoryAnalytics[] =>
    Array.from(sourceMap.values()).map((cat) => {
      const diff = cat.fact - cat.plan;
      const diffPercent =
        cat.plan > 0 ? Math.round(((cat.fact - cat.plan) / cat.plan) * 1000) / 10 : null;

      const items: AggregatedItemAnalytics[] = Array.from(cat.itemsMap.values()).map((it) => ({
        itemId: it.itemId,
        name: it.name,
        description: it.description,
        plan: it.plan,
        fact: it.fact,
        diff: it.fact - it.plan,
        diffPercent:
          it.plan > 0 ? Math.round(((it.fact - it.plan) / it.plan) * 1000) / 10 : null,
        avgMonthlyFact: Math.round(it.fact / avgDivisor),
      }));

      return {
        categoryId: cat.categoryId,
        name: cat.name,
        flow: cat.flow,
        incomeGroup: cat.incomeGroup,
        expenseGroup: cat.expenseGroup,
        plan: cat.plan,
        fact: cat.fact,
        diff,
        diffPercent,
        shareOfPeriodFactPercent: safePercent(cat.fact, periodTotalFact),
        avgMonthlyFact: Math.round(cat.fact / avgDivisor),
        items,
      };
    });

  const incomeCategories = finalizeCategories(incomeCatMap, totalIncomeFact);
  const expenseCategories = finalizeCategories(expenseCatMap, totalExpenseFact);

  const topExpenseCategories = [...expenseCategories]
    .filter((c) => c.fact > 0)
    .sort((a, b) => b.fact - a.fact);

  const overspentExpenseCategories = [...expenseCategories]
    .filter((c) => c.plan > 0 && c.diff > 0)
    .sort((a, b) => b.diff - a.diff);

  const totalNetPlan = totalIncomePlan - totalExpensePlan;
  const totalNetFact = totalIncomeFact - totalExpenseFact;
  const overallSavingsRatePercent =
    totalIncomeFact > 0
      ? Math.round(((totalIncomeFact - totalExpenseFact) / totalIncomeFact) * 1000) / 10
      : 0;

  return {
    startMonth,
    endMonth,
    monthsInRange: rangeKeys.length,
    existingMonthsCount,
    filledFactMonthsCount,
    hasMinimumPeriod: rangeKeys.length >= MIN_ANALYTICS_MONTHS && existingMonthsCount >= 2,
    timeline,
    totalIncomePlan,
    totalIncomeFact,
    totalExpensePlan,
    totalExpenseFact,
    totalNetPlan,
    totalNetFact,
    avgMonthlyIncomeFact: Math.round(totalIncomeFact / avgDivisor),
    avgMonthlyExpenseFact: Math.round(totalExpenseFact / avgDivisor),
    avgMonthlyNetFact: Math.round(totalNetFact / avgDivisor),
    overallSavingsRatePercent,
    reserveStart,
    reserveEnd: runningReserve,
    reserveDelta: runningReserve - reserveStart,
    incomeCategories,
    expenseCategories,
    topExpenseCategories,
    overspentExpenseCategories,
  };
}