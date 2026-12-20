import { describe, expect, it } from 'vitest';
import { parseRubles, rublesInputValue } from './money-input';

describe('parseRubles', () => {
  it.each([
    ['1450', 145000],
    ['1 450', 145000],
    ['1\u00a0450,5', 145050],
    ['1450.50', 145050],
    ['0,01', 1],
    ['1450 ₽', 145000],
  ])('%s → %d коп.', (input, kopecks) => {
    expect(parseRubles(input)).toBe(kopecks);
  });

  it.each(['', '0', '-5', 'abc', '12,345', '1.2.3', '12,'])('отклоняет «%s»', (input) => {
    expect(parseRubles(input)).toBeNull();
  });

  it('не теряет копейки на дробях', () => {
    expect(parseRubles('19,99')).toBe(1999);
    expect(parseRubles('1005,10')).toBe(100510);
  });
});

describe('rublesInputValue', () => {
  it('показывает копейки, только если они есть', () => {
    expect(rublesInputValue(145000)).toBe('1450');
    expect(rublesInputValue(145050)).toBe('1450,50');
    expect(rublesInputValue(5)).toBe('0,05');
    expect(rublesInputValue(null)).toBe('');
  });

  it('обратима для parseRubles', () => {
    for (const kopecks of [1, 99, 100, 145050, 13178600]) {
      expect(parseRubles(rublesInputValue(kopecks))).toBe(kopecks);
    }
  });
});
