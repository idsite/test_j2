/**
 * Цена, которую сотрудник вводит в рублях: «1 450», «1450,5», «1450.50».
 * Возвращает целые копейки или null, если строка — не положительная сумма.
 */
export function parseRubles(input: string): number | null {
  const normalized = input.replace(/[\s\u00a0\u202f₽]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;

  const [rubles = '0', fraction = ''] = normalized.split('.');
  const kopecks = Number(rubles) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(kopecks) && kopecks > 0 ? kopecks : null;
}

/** Копейки → строка для поля ввода: 145000 → «1450», 145050 → «1450,50». */
export function rublesInputValue(kopecks: number | null): string {
  if (kopecks === null) return '';
  const rubles = Math.trunc(kopecks / 100);
  const rest = kopecks % 100;
  return rest === 0 ? String(rubles) : `${rubles},${String(rest).padStart(2, '0')}`;
}
