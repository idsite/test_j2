import { describe, expect, it } from 'vitest';
import { countOf, formatDate, formatMoney, formatQuantity, pluralize } from './format';

/** Intl ставит неразрывные пробелы — в ожиданиях пишем обычные. */
const plain = (value: string): string => value.replace(/[\u00a0\u202f]/g, ' ');

describe('formatMoney', () => {
  it('показывает рубли без копеек, если копеек нет', () => {
    expect(plain(formatMoney(13_178_600))).toBe('131 786 ₽');
    expect(plain(formatMoney(203_800))).toBe('2 038 ₽');
    expect(plain(formatMoney(0))).toBe('0 ₽');
  });

  it('показывает копейки, когда они есть или когда об этом просят', () => {
    expect(plain(formatMoney(203_850))).toBe('2 038,50 ₽');
    expect(plain(formatMoney(13_178_600, { fraction: 'always' }))).toBe('131 786,00 ₽');
  });

  it('не разрывает сумму и знак валюты при переносе', () => {
    expect(formatMoney(13_178_600)).not.toContain(' ');
  });
});

describe('formatQuantity', () => {
  it('склеивает количество с единицей измерения', () => {
    expect(plain(formatQuantity(8, 'шт.'))).toBe('8 шт.');
    expect(plain(formatQuantity(2.5, 'м'))).toBe('2,5 м');
    expect(formatQuantity(32, 'шт.')).not.toContain(' ');
  });
});

describe('formatDate', () => {
  const iso = '2026-12-19T10:41:00Z';

  it('форматирует дату в заданном часовом поясе', () => {
    expect(plain(formatDate(iso, 'day', 'Europe/Moscow'))).toBe('19 дек.');
    expect(plain(formatDate(iso, 'full', 'Europe/Moscow'))).toBe('19 декабря 2026');
    expect(plain(formatDate(iso, 'datetime', 'Europe/Moscow'))).toBe('19 дек., 13:41');
  });
});

describe('pluralize', () => {
  const forms = ['позиция', 'позиции', 'позиций'] as const;

  it('выбирает форму по правилам русского языка', () => {
    expect([1, 21, 101].map((n) => pluralize(n, forms))).toEqual(['позиция', 'позиция', 'позиция']);
    expect([2, 3, 4, 22].map((n) => pluralize(n, forms))).toEqual(['позиции', 'позиции', 'позиции', 'позиции']);
    expect([0, 5, 9, 10, 11, 12, 14, 111].map((n) => pluralize(n, forms))).toEqual(Array(8).fill('позиций'));
  });

  it('countOf добавляет число', () => {
    expect(plain(countOf(9, forms))).toBe('9 позиций');
    expect(plain(countOf(1, forms))).toBe('1 позиция');
  });
});
