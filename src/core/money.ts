import type { Kopecks } from './types';

const MAX_SAFE_RUBLES = 1_000_000_000_000;

const rubFormatterInt = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 0,
});

const rubFormatterFrac = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Перевод числа рублей в целые копейки */
export function rubToKopecks(rubles: number): Kopecks {
  if (!Number.isFinite(rubles)) return 0;
  return Math.round(rubles * 100);
}

/** Перевод целых копеек в рубли */
export function kopecksToRub(kopecks: Kopecks): number {
  if (!Number.isFinite(kopecks)) return 0;
  return Math.round(kopecks) / 100;
}

/** Разбор одного положительного числового слагаемого в копейки без float-ошибок */
function parseUnsignedTermToKopecks(term: string): Kopecks | null {
  const match = /^(\d*)(?:\.(\d*))?$/.exec(term);
  if (!match) return null;

  const intPartStr = match[1] ?? '';
  const fracPartRaw = match[2];

  if (intPartStr === '' && (fracPartRaw === undefined || fracPartRaw === '')) {
    return null;
  }

  const intRub = intPartStr === '' ? 0 : Number.parseInt(intPartStr, 10);
  if (!Number.isFinite(intRub) || intRub > MAX_SAFE_RUBLES) {
    return null;
  }

  let kopPart = 0;
  if (fracPartRaw && fracPartRaw.length > 0) {
    const twoDigits = fracPartRaw.slice(0, 2).padEnd(2, '0');
    kopPart = Number.parseInt(twoDigits, 10);
    const thirdDigit = fracPartRaw[2];
    if (thirdDigit !== undefined && thirdDigit >= '5') {
      kopPart += 1;
    }
  }

  return intRub * 100 + kopPart;
}

/** Проверяет, содержит ли введённая строка арифметическое выражение из нескольких чеков */
export function isMoneyExpression(raw: string): boolean {
  const cleaned = raw.replace(/^=/, '').replace(/[\s\u00A0₽]/g, '').trim();
  if (!cleaned) return false;
  const withoutLeadingSign = cleaned.replace(/^[+-]/, '');
  return /[+-]/.test(withoutLeadingSign);
}

/**
 * Безопасный строковый парсер суммы или выражения чеков ("1551+3632+405-123") в копейки.
 * Возвращает null, если выражение ещё не дописано (например, заканчивается на "+").
 */
export function tryParseMoneyInput(raw: string, allowNegative = false): Kopecks | null {
  const cleaned = raw
    .replace(/^=/, '')
    .replace(/[\s\u00A0₽]/g, '')
    .replace(/,/g, '.')
    .trim();

  if (cleaned === '') return 0;

  // Незавершённый ввод оператора в конце ("1500+") ждёт следующего числа
  if (/[+-]$/.test(cleaned)) return null;

  const tokens = cleaned.match(/[+-]?[^+-]+/g);
  if (!tokens || tokens.length === 0) return null;

  let totalKopecks = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i] ?? '';
    let sign = 1;
    let body = token;

    if (body.startsWith('+')) {
      body = body.slice(1);
    } else if (body.startsWith('-')) {
      sign = -1;
      body = body.slice(1);
    }

    const parsedTerm = parseUnsignedTermToKopecks(body);
    if (parsedTerm === null) return null;

    totalKopecks += sign * parsedTerm;
  }

  if (!allowNegative && totalKopecks < 0) {
    return null;
  }

  if (Math.abs(totalKopecks) > MAX_SAFE_RUBLES * 100) {
    return null;
  }

  return totalKopecks;
}

/** Парсит пользовательский ввод в копейки (при ошибке возвращает 0) */
export function parseMoneyInput(raw: string, allowNegative = false): Kopecks {
  return tryParseMoneyInput(raw, allowNegative) ?? 0;
}

/** Форматирует копейки в чистую строку для редактируемого <input> (0 -> пустая строка) */
export function formatMoneyEditable(kopecks: Kopecks): string {
  const rounded = Math.round(kopecks);
  if (rounded === 0) return '';

  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  const rubInt = Math.trunc(abs / 100);
  const kop = abs % 100;

  if (kop === 0) {
    return `${sign}${rubInt}`;
  }
  return `${sign}${rubInt}.${String(kop).padStart(2, '0')}`;
}

/** Форматирует сумму в копейках для отображения в UI (например, "25 000 ₽") */
export function formatMoney(
  kopecks: Kopecks,
  options?: { alwaysShowKopecks?: boolean; withCurrency?: boolean }
): string {
  const rounded = Math.round(kopecks);
  const sign = rounded < 0 ? '−' : '';
  const abs = Math.abs(rounded);
  const hasKopecks = abs % 100 !== 0;
  const showFrac = options?.alwaysShowKopecks === true || hasKopecks;
  const withCurrency = options?.withCurrency !== false;

  const formatted = showFrac
    ? rubFormatterFrac.format(abs / 100)
    : rubFormatterInt.format(Math.trunc(abs / 100));

  return `${sign}${formatted}${withCurrency ? ' ₽' : ''}`;
}

/** Форматирует сумму с явным знаком "+" или "−" для отклонений и чистого потока */
export function formatSignedMoney(kopecks: Kopecks): string {
  const rounded = Math.round(kopecks);
  if (rounded === 0) return '0 ₽';
  const prefix = rounded > 0 ? '+' : '';
  return `${prefix}${formatMoney(rounded)}`;
}

/** Компактная запись для мобильных карточек и осей SVG-диаграмм ("85 тыс. ₽", "1,2 млн ₽") */
export function formatCompactMoney(kopecks: Kopecks): string {
  const rounded = Math.round(kopecks);
  const sign = rounded < 0 ? '−' : '';
  const absRub = Math.abs(rounded) / 100;

  if (absRub >= 1_000_000) {
    const mln = (absRub / 1_000_000).toFixed(absRub >= 10_000_000 ? 1 : 2).replace('.', ',');
    return `${sign}${mln} млн ₽`;
  }
  if (absRub >= 10_000) {
    const ths = Math.round(absRub / 1_000);
    return `${sign}${ths} тыс. ₽`;
  }
  return formatMoney(rounded);
}

/** Безопасный расчёт процента с защитой от деления на ноль */
export function safePercent(part: number, total: number, decimals = 1): number {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  const factor = 10 ** decimals;
  return Math.round((part / total) * 100 * factor) / factor;
}

/** Форматирование процентов ("18,5%" или "+12,4%") */
export function formatPercent(
  value: number,
  options?: { signed?: boolean; decimals?: number }
): string {
  if (!Number.isFinite(value)) return '0%';
  const decimals = options?.decimals ?? 1;
  const rounded = Number(value.toFixed(decimals));
  const absStr = Math.abs(rounded).toFixed(decimals).replace(/\.0+$/, '').replace('.', ',');

  if (rounded < 0) return `−${absStr}%`;
  if (rounded > 0 && options?.signed) return `+${absStr}%`;
  return `${absStr}%`;
}

/** Форматирование подушки безопасности в месяцах */
export function formatCushionMonths(months: number | null): string {
  if (months === null) return '—';
  return `${months.toFixed(1).replace('.', ',')} мес.`;
}