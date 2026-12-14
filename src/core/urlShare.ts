import LZString from 'lz-string';
import { createDefaultMasterTemplate, getCurrentMonthKey } from './defaults';
import type {
  BudgetCategory,
  BudgetItem,
  ExpenseEconomicGroup,
  FlowType,
  IncomeSourceGroup,
  Kopecks,
  SeminarState,
  TemplateCategory,
  TemplateItem,
} from './types';

export const MAX_SAFE_SHARE_URL_LENGTH = 1500;
export const SHARE_HASH_PREFIX = '#s=';

const INCOME_GROUPS: readonly IncomeSourceGroup[] = ['primary', 'additional', 'social'];
const EXPENSE_GROUPS: readonly ExpenseEconomicGroup[] = ['mandatory', 'wants', 'debt'];

const BASE_TEMPLATE = createDefaultMasterTemplate();
const DEFAULT_INC_CATS: readonly TemplateCategory[] = BASE_TEMPLATE.incomeCategories;
const DEFAULT_EXP_CATS: readonly TemplateCategory[] = BASE_TEMPLATE.expenseCategories;

const DEFAULT_ITEMS_LIST: readonly TemplateItem[] = [
  ...DEFAULT_INC_CATS.flatMap((c) => c.items),
  ...DEFAULT_EXP_CATS.flatMap((c) => c.items),
];

const DEFAULT_ITEM_INDEX_BY_ID = new Map<string, number>(
  DEFAULT_ITEMS_LIST.map((item, idx) => [item.id, idx])
);

const DEFAULT_INC_CAT_INDEX_BY_ID = new Map<string, number>(
  DEFAULT_INC_CATS.map((cat, idx) => [cat.id, idx])
);

const DEFAULT_EXP_CAT_INDEX_BY_ID = new Map<string, number>(
  DEFAULT_EXP_CATS.map((cat, idx) => [cat.id, idx])
);

/**
 * Компактные кортежи статей:
 * - number: стандартная статья без изменений с нулевыми суммами
 * - [itemIdx, plan, fact]: стандартная статья со стандартным именем и суммами
 * - [idOrIdx, customName, plan, fact, description?]: кастомная или переименованная статья
 */
type PackedItem =
  | number
  | [number, Kopecks, Kopecks]
  | [number | string, string, Kopecks, Kopecks]
  | [number | string, string, Kopecks, Kopecks, string];

/** [catIdxOrId, 0 | customName, groupCode, PackedItem[]] */
type PackedCategory = [number | string, 0 | string, number, PackedItem[]];

/** Корневой кортеж версии 1 */
type PackedSeminarTupleV1 = [
  1,
  [string, number, number, string, string, Kopecks], // family
  string, // monthKey
  [number, 0 | 1, Kopecks], // stressTest
  PackedCategory[], // incomeCategories
  PackedCategory[], // expenseCategories
];

export interface ShareUrlBuildResult {
  url: string;
  hash: string;
  length: number;
  isTooLong: boolean;
}

function packItem(item: BudgetItem): PackedItem {
  const idx = DEFAULT_ITEM_INDEX_BY_ID.get(item.id);
  const def = idx !== undefined ? DEFAULT_ITEMS_LIST[idx] : undefined;
  const hasSameDefaultName = def !== undefined && def.name === item.name;

  if (idx !== undefined && hasSameDefaultName && !item.description) {
    if (item.plan === 0 && item.fact === 0) {
      return idx;
    }
    return [idx, Math.round(item.plan), Math.round(item.fact)];
  }

  const idSlot: number | string = idx !== undefined ? idx : item.id;
  if (item.description) {
    return [idSlot, item.name, Math.round(item.plan), Math.round(item.fact), item.description];
  }
  return [idSlot, item.name, Math.round(item.plan), Math.round(item.fact)];
}

function unpackItem(packed: unknown, fallbackIndex: number): BudgetItem | null {
  if (typeof packed === 'number') {
    const def = DEFAULT_ITEMS_LIST[packed];
    if (!def) return null;
    return {
      id: def.id,
      name: def.name,
      plan: 0,
      fact: 0,
      description: '',
    };
  }

  if (!Array.isArray(packed) || packed.length < 3) return null;

  // Формат [itemIdx, plan, fact]
  if (typeof packed[0] === 'number' && typeof packed[1] === 'number') {
    const def = DEFAULT_ITEMS_LIST[packed[0]];
    if (!def) return null;
    return {
      id: def.id,
      name: def.name,
      plan: Number(packed[1]) || 0,
      fact: Number(packed[2]) || 0,
      description: '',
    };
  }

  // Формат [idOrIdx, customName, plan, fact, description?]
  if (typeof packed[1] === 'string') {
    const first = packed[0];
    const def = typeof first === 'number' ? DEFAULT_ITEMS_LIST[first] : undefined;
    const id = def ? def.id : typeof first === 'string' && first ? first : `item-u-${fallbackIndex}`;
    return {
      id,
      name: packed[1],
      plan: Number(packed[2]) || 0,
      fact: Number(packed[3]) || 0,
      description: typeof packed[4] === 'string' ? packed[4] : '',
    };
  }

  return null;
}

function packCategories(categories: BudgetCategory[], flow: FlowType): PackedCategory[] {
  const catIndexMap =
    flow === 'income' ? DEFAULT_INC_CAT_INDEX_BY_ID : DEFAULT_EXP_CAT_INDEX_BY_ID;
  const defList = flow === 'income' ? DEFAULT_INC_CATS : DEFAULT_EXP_CATS;

  return categories.map((cat) => {
    const idx = catIndexMap.get(cat.id);
    const def = idx !== undefined ? defList[idx] : undefined;
    const idSlot: number | string = idx !== undefined ? idx : cat.id;
    const nameSlot: 0 | string = def && def.name === cat.name ? 0 : cat.name;

    const groupCode =
      flow === 'income'
        ? Math.max(0, INCOME_GROUPS.indexOf(cat.incomeGroup ?? 'primary'))
        : Math.max(0, EXPENSE_GROUPS.indexOf(cat.expenseGroup ?? 'mandatory'));

    return [idSlot, nameSlot, groupCode, cat.items.map(packItem)];
  });
}

function unpackCategories(rawList: unknown, flow: FlowType): BudgetCategory[] {
  if (!Array.isArray(rawList)) return [];
  const defList = flow === 'income' ? DEFAULT_INC_CATS : DEFAULT_EXP_CATS;
  const result: BudgetCategory[] = [];

  rawList.forEach((entry, catPos) => {
    if (!Array.isArray(entry) || entry.length < 4) return;
    const [idSlot, nameSlot, groupCodeRaw, rawItems] = entry as [
      unknown,
      unknown,
      unknown,
      unknown,
    ];

    const def = typeof idSlot === 'number' ? defList[idSlot] : undefined;
    const id =
      def?.id ?? (typeof idSlot === 'string' && idSlot ? idSlot : `${flow}-cat-${catPos}`);
    const name =
      typeof nameSlot === 'string' && nameSlot
        ? nameSlot
        : def?.name ?? 'Категория';

    const groupIdx = typeof groupCodeRaw === 'number' ? groupCodeRaw : 0;
    const rawItemsArr = Array.isArray(rawItems) ? rawItems : [];
    const items: BudgetItem[] = [];

    rawItemsArr.forEach((rawIt, itemPos) => {
      const unpacked = unpackItem(rawIt, itemPos);
      if (unpacked) items.push(unpacked);
    });

    const category: BudgetCategory = {
      id,
      name,
      flow,
      collapsed: false,
      items,
    };

    if (flow === 'income') {
      category.incomeGroup = INCOME_GROUPS[groupIdx] ?? 'primary';
    } else {
      category.expenseGroup = EXPENSE_GROUPS[groupIdx] ?? 'mandatory';
    }

    result.push(category);
  });

  return result;
}

/** Сжимает состояние семинара в строку хэша "#s=..." */
export function encodeSeminarStateToHash(state: SeminarState): string {
  const tuple: PackedSeminarTupleV1 = [
    1,
    [
      state.family.familyName,
      state.family.membersCount,
      state.family.earnersCount,
      state.family.city,
      state.family.description,
      Math.round(state.family.initialReserve),
    ],
    state.budget.monthKey,
    [
      state.stressTest.inflationPercent,
      state.stressTest.loseAdditionalIncome ? 1 : 0,
      Math.round(state.stressTest.unexpectedExpense),
    ],
    packCategories(state.budget.incomeCategories, 'income'),
    packCategories(state.budget.expenseCategories, 'expense'),
  ];

  const compressed = LZString.compressToEncodedURIComponent(JSON.stringify(tuple));
  return `${SHARE_HASH_PREFIX}${compressed}`;
}

/** Формирует полную ссылку для отправки расчёта семинара с проверкой лимита 1500 символов */
export function buildSeminarShareUrl(
  state: SeminarState,
  baseUrl?: string
): ShareUrlBuildResult {
  const hash = encodeSeminarStateToHash(state);
  const cleanBase =
    baseUrl ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}${window.location.search}`
      : 'https://example.github.io/rhtu-family-budget/');

  const url = `${cleanBase}${hash}`;
  return {
    url,
    hash,
    length: url.length,
    isTooLong: url.length > MAX_SAFE_SHARE_URL_LENGTH,
  };
}

/** Распаковывает состояние семинара из хэша "#s=..." или полной URL-ссылки */
export function decodeSeminarStateFromHash(hashOrUrl: string): SeminarState | null {
  try {
    const markerIdx = hashOrUrl.indexOf(SHARE_HASH_PREFIX);
    if (markerIdx === -1) return null;

    const payload = hashOrUrl.slice(markerIdx + SHARE_HASH_PREFIX.length).trim();
    if (!payload) return null;

    const json = LZString.decompressFromEncodedURIComponent(payload);
    if (!json) return null;

    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed) || parsed[0] !== 1 || parsed.length < 6) {
      return null;
    }

    const [, familyRaw, monthKeyRaw, stressRaw, incRaw, expRaw] = parsed as [
      unknown,
      unknown,
      unknown,
      unknown,
      unknown,
      unknown,
    ];

    if (!Array.isArray(familyRaw) || familyRaw.length < 6 || !Array.isArray(stressRaw)) {
      return null;
    }

    return {
      schemaVersion: 1,
      family: {
        familyName: String(familyRaw[0] ?? 'Учебная семья'),
        membersCount: Math.max(1, Number(familyRaw[1]) || 1),
        earnersCount: Math.max(0, Number(familyRaw[2]) || 0),
        city: String(familyRaw[3] ?? ''),
        description: String(familyRaw[4] ?? ''),
        initialReserve: Number(familyRaw[5]) || 0,
      },
      budget: {
        monthKey:
          typeof monthKeyRaw === 'string' && /^\d{4}-\d{2}$/.test(monthKeyRaw)
            ? monthKeyRaw
            : getCurrentMonthKey(),
        updatedAt: new Date().toISOString(),
        incomeCategories: unpackCategories(incRaw, 'income'),
        expenseCategories: unpackCategories(expRaw, 'expense'),
      },
      stressTest: {
        inflationPercent: Math.max(0, Number(stressRaw[0]) || 0),
        loseAdditionalIncome: stressRaw[1] === 1 || stressRaw[1] === true,
        unexpectedExpense: Math.max(0, Number(stressRaw[2]) || 0),
      },
    };
  } catch {
    return null;
  }
}

/**
 * Считывает расчёт из адресной строки браузера при открытии ссылки "#s=..."
 * и автоматически очищает адресную строку через history.replaceState.
 */
export function consumeSeminarStateFromWindowUrl(): SeminarState | null {
  if (typeof window === 'undefined' || !window.location.hash) {
    return null;
  }

  const decoded = decodeSeminarStateFromHash(window.location.hash);
  if (!decoded) return null;

  try {
    const cleanUrl = `${window.location.pathname}${window.location.search}`;
    window.history.replaceState(null, '', cleanUrl);
  } catch {
    // Игнорируем возможные ограничения SecurityError в нестандартных окружениях
  }

  return decoded;
}