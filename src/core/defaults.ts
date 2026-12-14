import type {
  BudgetCategory,
  BudgetTemplate,
  Kopecks,
  MonthBudget,
  MonthKey,
  PersonalProfile,
  SeminarState,
  TemplateCategory,
} from './types';

/** Перевод рублей в целые копейки */
export const rub = (amountRub: number): Kopecks => Math.round(amountRub * 100);

/** Возвращает текущий системный месяц в формате YYYY-MM */
export function getCurrentMonthKey(): MonthKey {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/** Стандартное дерево категорий доходов (Песочница: План = 0) */
export function createDefaultIncomeTemplate(): TemplateCategory[] {
  return [
    {
      id: 'inc-primary',
      name: '1. Основной доход',
      flow: 'income',
      incomeGroup: 'primary',
      items: [
        { id: 'inc-salary', name: 'Зарплата (основная работа)', defaultPlan: 0, description: '' },
        { id: 'inc-bonus', name: 'Премии и бонусы', defaultPlan: 0, description: '' },
      ],
    },
    {
      id: 'inc-additional',
      name: '2. Дополнительный заработок',
      flow: 'income',
      incomeGroup: 'additional',
      items: [
        { id: 'inc-freelance', name: 'Подработка / Фриланс', defaultPlan: 0, description: '' },
        { id: 'inc-project', name: 'Сезонный или проектный доход', defaultPlan: 0, description: '' },
      ],
    },
    {
      id: 'inc-social',
      name: '3. Социальные и прочие поступления',
      flow: 'income',
      incomeGroup: 'social',
      items: [
        { id: 'inc-stipend', name: 'Стипендии / Пособия / Пенсии', defaultPlan: 0, description: '' },
        { id: 'inc-passive', name: 'Проценты по вкладам / Сдача имущества', defaultPlan: 0, description: '' },
      ],
    },
  ];
}

/** Стандартное дерево из 9 категорий расходов (Песочница: План = 0) */
export function createDefaultExpenseTemplate(): TemplateCategory[] {
  return [
    {
      id: 'exp-housing',
      name: '1. Жильё и коммунальные услуги',
      flow: 'expense',
      expenseGroup: 'mandatory',
      items: [
        { id: 'exp-rent', name: 'Аренда жилья', defaultPlan: 0, description: '' },
        { id: 'exp-utilities', name: 'ЖКХ (вода, свет, отопление, ТБО)', defaultPlan: 0, description: '' },
        { id: 'exp-overhaul', name: 'Капремонт и содержание дома', defaultPlan: 0, description: '' },
        { id: 'exp-internet', name: 'Домашний интернет и ТВ', defaultPlan: 0, description: '' },
      ],
    },
    {
      id: 'exp-food',
      name: '2. Питание и быт',
      flow: 'expense',
      expenseGroup: 'mandatory',
      items: [
        { id: 'exp-groceries', name: 'Продукты домой', defaultPlan: 0, description: '' },
        { id: 'exp-lunch', name: 'Обеды на работе / учебе', defaultPlan: 0, description: '' },
        { id: 'exp-household', name: 'Бытовая химия и хозтовары', defaultPlan: 0, description: '' },
      ],
    },
    {
      id: 'exp-transport',
      name: '3. Транспорт и автомобиль',
      flow: 'expense',
      expenseGroup: 'mandatory',
      items: [
        { id: 'exp-transit', name: 'Общественный транспорт / Такси', defaultPlan: 0, description: '' },
        { id: 'exp-fuel', name: 'Топливо (бензин)', defaultPlan: 0, description: '' },
        { id: 'exp-car-service', name: 'ТО, расходники и парковка', defaultPlan: 0, description: '' },
      ],
    },
    {
      id: 'exp-taxes',
      name: '4. Налоги и страхование',
      flow: 'expense',
      expenseGroup: 'mandatory',
      items: [
        { id: 'exp-tax-realty', name: 'Налог на жильё и недвижимость', defaultPlan: 0, description: '' },
        { id: 'exp-tax-car', name: 'Транспортный налог', defaultPlan: 0, description: '' },
        { id: 'exp-tax-land', name: 'Земельный / прочие имущественные налоги', defaultPlan: 0, description: '' },
        { id: 'exp-insurance', name: 'Страхование (ОСАГО / имущество)', defaultPlan: 0, description: '' },
      ],
    },
    {
      id: 'exp-debt',
      name: '5. Кредиты и обязательства',
      flow: 'expense',
      expenseGroup: 'debt',
      items: [
        { id: 'exp-mortgage', name: 'Ипотека', defaultPlan: 0, description: '' },
        { id: 'exp-loan', name: 'Потребительский кредит / Автокредит', defaultPlan: 0, description: '' },
        { id: 'exp-credit-card', name: 'Кредитные карты / Рассрочки', defaultPlan: 0, description: '' },
      ],
    },
    {
      id: 'exp-health',
      name: '6. Здоровье и связь',
      flow: 'expense',
      expenseGroup: 'mandatory',
      items: [
        { id: 'exp-mobile', name: 'Мобильная связь', defaultPlan: 0, description: '' },
        { id: 'exp-pharmacy', name: 'Аптека и лекарства', defaultPlan: 0, description: '' },
        { id: 'exp-doctors', name: 'Врачи, стоматология и анализы', defaultPlan: 0, description: '' },
      ],
    },
    {
      id: 'exp-clothing',
      name: '7. Одежда и личный уход',
      flow: 'expense',
      expenseGroup: 'wants',
      items: [
        { id: 'exp-clothes', name: 'Одежда и обувь', defaultPlan: 0, description: '' },
        { id: 'exp-care', name: 'Стрижка и уход за собой', defaultPlan: 0, description: '' },
      ],
    },
    {
      id: 'exp-education',
      name: '8. Образование и дети',
      flow: 'expense',
      expenseGroup: 'mandatory',
      items: [
        { id: 'exp-courses', name: 'Курсы, книги и учебные материалы', defaultPlan: 0, description: '' },
        { id: 'exp-kids', name: 'Кружки, школа / детский сад', defaultPlan: 0, description: '' },
      ],
    },
    {
      id: 'exp-leisure',
      name: '9. Досуг и непредвиденное',
      flow: 'expense',
      expenseGroup: 'wants',
      items: [
        { id: 'exp-cafe', name: 'Кафе, кино и развлечения', defaultPlan: 0, description: '' },
        { id: 'exp-subs', name: 'Подписки и цифровые сервисы', defaultPlan: 0, description: '' },
        { id: 'exp-gifts', name: 'Подарки и праздники', defaultPlan: 0, description: '' },
        { id: 'exp-unexpected', name: 'Непредвиденные расходы', defaultPlan: 0, description: '' },
      ],
    },
  ];
}

/** Создает чистый Живой шаблон по умолчанию */
export function createDefaultMasterTemplate(): BudgetTemplate {
  return {
    updatedAt: new Date().toISOString(),
    incomeCategories: createDefaultIncomeTemplate(),
    expenseCategories: createDefaultExpenseTemplate(),
  };
}

/** Разворачивает новый месяц из Живого шаблона (План переносится, Факт = 0) */
export function instantiateMonthFromTemplate(
  monthKey: MonthKey,
  template: BudgetTemplate
): MonthBudget {
  const mapCategory = (cat: TemplateCategory): BudgetCategory => ({
    id: cat.id,
    name: cat.name,
    flow: cat.flow,
    incomeGroup: cat.incomeGroup,
    expenseGroup: cat.expenseGroup,
    collapsed: false,
    items: cat.items.map((item) => ({
      id: item.id,
      name: item.name,
      plan: item.defaultPlan,
      fact: 0,
      description: item.description,
    })),
  });

  return {
    monthKey,
    updatedAt: new Date().toISOString(),
    incomeCategories: template.incomeCategories.map(mapCategory),
    expenseCategories: template.expenseCategories.map(mapCategory),
  };
}

/** Извлекает обновленный Живой шаблон из отредактированного пользователем месяца */
export function extractTemplateFromMonth(month: MonthBudget): BudgetTemplate {
  const toTemplateCat = (cat: BudgetCategory): TemplateCategory => ({
    id: cat.id,
    name: cat.name,
    flow: cat.flow,
    incomeGroup: cat.incomeGroup,
    expenseGroup: cat.expenseGroup,
    items: cat.items.map((item) => ({
      id: item.id,
      name: item.name,
      defaultPlan: item.plan,
      description: item.description,
    })),
  });

  return {
    updatedAt: new Date().toISOString(),
    incomeCategories: month.incomeCategories.map(toTemplateCat),
    expenseCategories: month.expenseCategories.map(toTemplateCat),
  };
}

/** Создает стартовый пустой профиль («Песочницу») для Локальной версии */
export function createSandboxProfile(name = 'Мой бюджет'): PersonalProfile {
  const currentMonth = getCurrentMonthKey();
  const masterTemplate = createDefaultMasterTemplate();

  return {
    id: `prof-${Date.now()}`,
    name,
    initialReserve: 0,
    autoSyncTemplate: true,
    masterTemplate,
    activeMonthKey: currentMonth,
    months: {
      [currentMonth]: instantiateMonthFromTemplate(currentMonth, masterTemplate),
    },
  };
}

/** Создает чистый стартовый кейс для Веб-версии семинара */
export function createEmptySeminarState(): SeminarState {
  const template = createDefaultMasterTemplate();
  return {
    schemaVersion: 1,
    family: {
      familyName: 'Новая учебная семья',
      membersCount: 3,
      earnersCount: 2,
      city: 'Москва',
      description:
        'Опишите состав семьи, профессии взрослых, наличие жилья/автомобиля, кредитов и финансовые цели.',
      initialReserve: rub(150000),
    },
    budget: instantiateMonthFromTemplate(getCurrentMonthKey(), template),
    stressTest: {
      inflationPercent: 10,
      loseAdditionalIncome: false,
      unexpectedExpense: rub(20000),
    },
  };
}