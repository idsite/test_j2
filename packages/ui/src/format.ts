const NBSP = '\u00a0';

export interface MoneyOptions {
  currency?: string;
  /** auto — копейки показываем, только если они есть; always — всегда два знака. */
  fraction?: 'auto' | 'always';
}

/** Деньги приходят в целых копейках: 13178600 → «131 786 ₽». */
export function formatMoney(kopecks: number, options: MoneyOptions = {}): string {
  const { currency = 'RUB', fraction = 'auto' } = options;
  const digits = fraction === 'always' || kopecks % 100 !== 0 ? 2 : 0;

  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(kopecks / 100);
}

/** «8 шт.» — число и единица не разрываются при переносе. */
export function formatQuantity(quantity: number, unit: string): string {
  return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 3 }).format(quantity)}${NBSP}${unit}`;
}

export type DateStyle = 'day' | 'full' | 'datetime';

const DATE_FORMATS: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  day: { day: 'numeric', month: 'short' },
  full: { day: 'numeric', month: 'long', year: 'numeric' },
  datetime: { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' },
};

/**
 * day — «19 дек.», full — «19 декабря 2026», datetime — «19 дек., 13:41».
 * Часовой пояс — пользователя; параметр timeZone нужен тестам.
 */
export function formatDate(iso: string | Date, style: DateStyle = 'day', timeZone?: string): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('ru-RU', { ...DATE_FORMATS[style], timeZone })
    .format(date)
    .replace(/\s*г\.$/, '');
}

/** Формы для 1, 2–4 и 5+: pluralize(9, ['позиция', 'позиции', 'позиций']) → «позиций». */
export function pluralize(count: number, forms: readonly [one: string, few: string, many: string]): string {
  const mod10 = Math.abs(count) % 10;
  const mod100 = Math.abs(count) % 100;

  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

/** «9 позиций» — число вместе с правильной формой слова. */
export function countOf(count: number, forms: readonly [one: string, few: string, many: string]): string {
  return `${count}${NBSP}${pluralize(count, forms)}`;
}
