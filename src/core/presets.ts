import { createEmptySeminarState, rub } from './defaults';
import type { Kopecks, MonthBudget, SeminarState } from './types';

export type SeminarPresetId = 'sokolov' | 'students' | 'empty';

export interface SeminarPresetMeta {
  id: SeminarPresetId;
  title: string;
  subtitle: string;
}

export const SEMINAR_PRESET_LIST: readonly SeminarPresetMeta[] = [
  {
    id: 'sokolov',
    title: 'Семья Соколовых',
    subtitle: '3 чел. • Ипотека, авто, налоги и подработка',
  },
  {
    id: 'students',
    title: 'Пара студентов РХТУ',
    subtitle: '2 чел. • Общежитие, стипендии и стажировка',
  },
  {
    id: 'empty',
    title: 'Пустой шаблон',
    subtitle: 'Чистый лист для новой подгруппы на семинаре',
  },
] as const;

type AmountPair = [planRub: number, factRub: number];

function fillMonthAmounts(
  budget: MonthBudget,
  amountsById: Record<string, AmountPair>
): MonthBudget {
  const applyToCategories = (categories: MonthBudget['incomeCategories']) =>
    categories.map((cat) => ({
      ...cat,
      items: cat.items.map((item) => {
        const pair = amountsById[item.id];
        if (!pair) return item;
        const [planRub, factRub]: [number, number] = pair;
        const plan: Kopecks = rub(planRub);
        const fact: Kopecks = rub(factRub);
        return { ...item, plan, fact };
      }),
    }));

  return {
    ...budget,
    incomeCategories: applyToCategories(budget.incomeCategories),
    expenseCategories: applyToCategories(budget.expenseCategories),
  };
}

/** Создаёт свежую копию учебного кейса по его идентификатору */
export function createSeminarPreset(presetId: SeminarPresetId): SeminarState {
  const base = createEmptySeminarState();

  if (presetId === 'empty') {
    return base;
  }

  if (presetId === 'sokolov') {
    return {
      schemaVersion: 1,
      family: {
        familyName: 'Семья Соколовых',
        membersCount: 3,
        earnersCount: 2,
        city: 'Москва',
        description:
          'Супруги (инженер-технолог и специалист по логистике) и сын-школьник 10 лет. Собственная двухкомнатная квартира в ипотеке, легковой автомобиль. Ежемесячно резервируют средства на налог на недвижимость, транспортный налог и полис ОСАГО. Глава семьи берёт проектные подработки.',
        initialReserve: rub(240_000),
      },
      budget: fillMonthAmounts(base.budget, {
        // Доходы (План: 208 000 ₽ | Факт: 210 200 ₽)
        'inc-salary': [165_000, 165_000],
        'inc-bonus': [15_000, 20_000],
        'inc-freelance': [25_000, 22_000],
        'inc-passive': [3_000, 3_200],
        // Расходы (План: 176 850 ₽ | Факт: 193 150 ₽)
        'exp-utilities': [9_500, 10_400],
        'exp-overhaul': [1_800, 1_800],
        'exp-internet': [900, 900],
        'exp-groceries': [38_000, 41_500],
        'exp-lunch': [12_000, 13_200],
        'exp-household': [3_500, 3_800],
        'exp-transit': [3_500, 3_600],
        'exp-fuel': [9_000, 9_800],
        'exp-car-service': [4_000, 4_500],
        'exp-tax-realty': [900, 900],
        'exp-tax-car': [750, 750],
        'exp-insurance': [1_200, 1_200],
        'exp-mortgage': [46_000, 46_000],
        'exp-credit-card': [6_000, 6_000],
        'exp-mobile': [2_100, 2_100],
        'exp-pharmacy': [3_000, 4_600],
        'exp-clothes': [8_000, 9_500],
        'exp-care': [3_500, 3_500],
        'exp-kids': [11_000, 11_000],
        'exp-cafe': [8_000, 12_400],
        'exp-subs': [1_200, 1_200],
        'exp-gifts': [3_000, 4_500],
      }),
      stressTest: {
        inflationPercent: 12,
        loseAdditionalIncome: true,
        unexpectedExpense: rub(35_000),
      },
    };
  }

  // presetId === 'students'
  return {
    schemaVersion: 1,
    family: {
      familyName: 'Пара студентов РХТУ',
      membersCount: 2,
      earnersCount: 2,
      city: 'Москва',
      description:
        'Два студента магистратуры РХТУ им. Д. И. Менделеева, проживают в общежитии. Получают стипендии, работают лаборантами-исследователями на полставки и подрабатывают репетиторством по химии и физике. Кредитов нет, формируют финансовую подушку.',
      initialReserve: rub(65_000),
    },
    budget: fillMonthAmounts(base.budget, {
      // Доходы (План: 92 800 ₽ | Факт: 96 850 ₽)
      'inc-salary': [55_000, 55_000],
      'inc-freelance': [28_000, 32_000],
      'inc-stipend': [9_000, 9_000],
      'inc-passive': [800, 850],
      // Расходы (План: 66 600 ₽ | Факт: 71 000 ₽)
      'exp-rent': [4_200, 4_200],
      'exp-internet': [600, 600],
      'exp-groceries': [24_000, 25_800],
      'exp-lunch': [8_500, 9_400],
      'exp-household': [1_800, 1_600],
      'exp-transit': [2_400, 2_900],
      'exp-mobile': [1_300, 1_300],
      'exp-pharmacy': [1_500, 1_200],
      'exp-clothes': [6_000, 5_500],
      'exp-care': [2_000, 2_200],
      'exp-courses': [3_500, 3_500],
      'exp-cafe': [8_000, 10_500],
      'exp-subs': [800, 800],
      'exp-unexpected': [2_000, 1_500],
    }),
    stressTest: {
      inflationPercent: 10,
      loseAdditionalIncome: true,
      unexpectedExpense: rub(15_000),
    },
  };
}