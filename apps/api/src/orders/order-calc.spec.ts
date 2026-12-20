import { describe, expect, it } from 'vitest';
import { computeTotals, derivePaymentStatus, lineTotalKopecks, type CalcInvoice, type CalcItem } from './order-calc.js';

const matched = (lineTotalKopecks: number): CalcItem => ({ status: 'matched', lineTotalKopecks });
const pending: CalcItem = { status: 'pending', lineTotalKopecks: null };
const unavailable: CalcItem = { status: 'unavailable', lineTotalKopecks: null };
const invoice = (status: CalcInvoice['status'], totalKopecks = 100): CalcInvoice => ({ status, totalKopecks });

describe('статус оплаты', () => {
  it('выводится из счетов', () => {
    const items = [matched(100)];
    expect(derivePaymentStatus([], items)).toBe('not_invoiced');
    expect(derivePaymentStatus([invoice('issued')], items)).toBe('awaiting_payment');
    expect(derivePaymentStatus([invoice('paid')], items)).toBe('paid');
    expect(derivePaymentStatus([invoice('paid'), invoice('issued')], items)).toBe('partially_paid');
  });

  it('пока позиции подбираются, заявка оплачена только частично, даже если все счета оплачены', () => {
    expect(derivePaymentStatus([invoice('paid')], [matched(100), pending])).toBe('partially_paid');
    // Подбор закончен: недоступная позиция в счёт не войдёт, платить больше не за что.
    expect(derivePaymentStatus([invoice('paid')], [matched(100), unavailable])).toBe('paid');
  });

  it('позиция в подборе не меняет статус, пока оплаты не было', () => {
    expect(derivePaymentStatus([], [pending])).toBe('not_invoiced');
    expect(derivePaymentStatus([invoice('issued')], [matched(100), pending])).toBe('awaiting_payment');
  });

  it('не учитывает аннулированные счета', () => {
    const items = [matched(100)];
    expect(derivePaymentStatus([invoice('void')], items)).toBe('not_invoiced');
    expect(derivePaymentStatus([invoice('void'), invoice('issued')], items)).toBe('awaiting_payment');
    expect(derivePaymentStatus([invoice('void'), invoice('paid')], items)).toBe('paid');
  });
});

describe('итоги заявки', () => {
  it('позиция без предложения не входит в сумму и делает итог предварительным', () => {
    const totals = computeTotals('offer_partial', [matched(1_630_400), matched(2_896_000), pending], [
      invoice('issued', 4_526_400),
    ]);

    expect(totals).toMatchObject({
      totalCount: 3,
      pricedCount: 2,
      pendingCount: 1,
      pricedTotalKopecks: 4_526_400,
      dueTotalKopecks: 4_526_400,
      paidTotalKopecks: 0,
      isFinal: false,
    });
  });

  it('итог окончательный, когда предложение отправлено и подбирать больше нечего', () => {
    expect(computeTotals('offer_ready', [matched(100), unavailable], []).isFinal).toBe(true);
    expect(computeTotals('offer_ready', [matched(100), unavailable], []).unavailableCount).toBe(1);
  });

  it('до отправки предложения итог предварительный, даже если всё подобрано', () => {
    expect(computeTotals('matching', [matched(100), matched(200)], []).isFinal).toBe(false);
  });

  it('разделяет оплаченное и неоплаченное, аннулированное не считает', () => {
    const totals = computeTotals('offer_ready', [matched(700), matched(300)], [
      invoice('void', 700),
      invoice('paid', 700),
      invoice('issued', 300),
    ]);
    expect(totals.paidTotalKopecks).toBe(700);
    expect(totals.dueTotalKopecks).toBe(300);
  });
});

describe('сумма строки', () => {
  it('считается в копейках и округляется для дробного количества', () => {
    expect(lineTotalKopecks(8, 203_800)).toBe(1_630_400);
    expect(lineTotalKopecks(2.5, 33_333)).toBe(83_333);
  });
});
