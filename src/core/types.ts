/** Денежная сумма в целых копейках (например, 25 000 ₽ = 2500000) */
export type Kopecks = number;

/** Ключ месяца в формате YYYY-MM (например, "2026-12") */
export type MonthKey = string;

export type AppContour = 'seminar' | 'personal';
export type ThemeMode = 'light' | 'dark';
export type FlowType = 'income' | 'expense';

/** Экономическая классификация доходов */
export type IncomeSourceGroup =
  | 'primary'     // Основной доход (зарплата, премии)
  | 'additional'  // Доп. заработок (подработка, фриланс — отключается в стресс-тесте)
  | 'social';     // Социальные и пассивные поступления (стипендии, вклады, аренда)

/** Экономическая классификация расходов (для модели 50/30/20, ПДН и стресс-теста) */
export type ExpenseEconomicGroup =
  | 'mandatory'   // Базовые обязательные расходы и налоги
  | 'wants'       // Желания, комфорт и досуг
  | 'debt';       // Кредиты, ипотека и долговые обязательства

/** Уровень 2: Конкретная статья дохода или расхода */
export interface BudgetItem {
  id: string;
  name: string;
  plan: Kopecks;
  fact: Kopecks;
  /** Подробная заметка к статье (активно используется в Локальной версии) */
  description: string;
}

/** Уровень 1: Категория (сворачиваемая группа статей) */
export interface BudgetCategory {
  id: string;
  name: string;
  flow: FlowType;
  incomeGroup?: IncomeSourceGroup;
  expenseGroup?: ExpenseEconomicGroup;
  collapsed?: boolean;
  items: BudgetItem[];
}

/** Полный срез бюджета за один конкретный месяц */
export interface MonthBudget {
  monthKey: MonthKey;
  updatedAt: string;
  monthNote?: string;
  incomeCategories: BudgetCategory[];
  expenseCategories: BudgetCategory[];
}

/* ============================================================================
 * ЖИВОЙ ШАБЛОН И ПРОФИЛИ (КОНТУР 2 — ЛОКАЛЬНАЯ ВЕРСИЯ НА ПК)
 * ========================================================================== */

export interface TemplateItem {
  id: string;
  name: string;
  defaultPlan: Kopecks;
  description: string;
}

export interface TemplateCategory {
  id: string;
  name: string;
  flow: FlowType;
  incomeGroup?: IncomeSourceGroup;
  expenseGroup?: ExpenseEconomicGroup;
  items: TemplateItem[];
}

/** Живой шаблон профиля, из которого рождаются следующие месяцы (Факт = 0) */
export interface BudgetTemplate {
  updatedAt: string;
  incomeCategories: TemplateCategory[];
  expenseCategories: TemplateCategory[];
}

export interface PersonalProfile {
  id: string;
  name: string;
  /** Стартовые накопления на момент начала ведения профиля */
  initialReserve: Kopecks;
  /** Автоматически обновлять живой шаблон при редактировании структуры и планов */
  autoSyncTemplate: boolean;
  masterTemplate: BudgetTemplate;
  activeMonthKey: MonthKey;
  /** Словарь всех созданных месяцев по ключу YYYY-MM */
  months: Record<MonthKey, MonthBudget>;
}

export interface PersonalDatabase {
  schemaVersion: 1;
  lastBackupAt: string | null;
  unsavedChangesCount: number;
  activeProfileId: string;
  profiles: PersonalProfile[];
}

/* ============================================================================
 * УЧЕБНЫЙ КЕЙС И СТРЕСС-ТЕСТ (КОНТУР 1 — ВЕБ-ВЕРСИЯ ДЛЯ СЕМИНАРА)
 * ========================================================================== */

export interface SeminarFamilyMeta {
  familyName: string;
  membersCount: number;
  earnersCount: number;
  city: string;
  /** Текстовая легенда выдуманной семьи для защиты на семинаре */
  description: string;
  /** Текущая финансовая подушка семьи */
  initialReserve: Kopecks;
}

export interface StressTestConfig {
  /** Рост обязательных расходов из-за инфляции (0–30%) */
  inflationPercent: number;
  /** Потеря всех источников дополнительного заработка */
  loseAdditionalIncome: boolean;
  /** Разовый непредвиденный расход (поломка, лечение и т.д.) */
  unexpectedExpense: Kopecks;
}

export interface SeminarState {
  schemaVersion: 1;
  family: SeminarFamilyMeta;
  budget: MonthBudget;
  stressTest: StressTestConfig;
}