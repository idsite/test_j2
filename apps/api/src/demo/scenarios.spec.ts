import { describe, expect, it } from 'vitest';
import { computeTotals, derivePaymentStatus } from '../orders/order-calc.js';
import { loadMaterials, parseCsv } from './materials.js';
import { buildScenario, SCENARIO_KEYS, SCENARIOS, type ScenarioKey } from './scenarios.js';

// Сценарии строятся из настоящих учебных данных — заодно проверяем, что они согласованы.
const materials = loadMaterials();
const now = new Date('2026-12-20T12:00:00Z');
const build = (key: ScenarioKey) => buildScenario(key, materials, now);

const summary = (key: ScenarioKey) => {
  const scenario = build(key);
  const totals = computeTotals(scenario.status, scenario.items, scenario.invoices);
  return {
    status: scenario.status,
    payment: derivePaymentStatus(scenario.invoices, scenario.items),
    priced: `${totals.pricedCount}/${totals.totalCount}`,
    total: totals.pricedTotalKopecks,
    final: totals.isFinal,
  };
};

describe('учебные данные', () => {
  it('order.json и positions.csv согласованы: 9 из 10 позиций на 131 786 ₽', () => {
    expect(materials.number).toBe('853933');
    expect(materials.items).toHaveLength(10);
    expect(materials.items.filter((item) => item.status === 'matched')).toHaveLength(9);
    expect(materials.totalKopecks).toBe(13_178_600);
  });

  it('CSV разбирается с кавычками и запятыми внутри значений', () => {
    expect(parseCsv('id,name\n1,"Труба, 3 м"\n2,"Отвод ""45°"""\n')).toEqual([
      ['id', 'name'],
      ['1', 'Труба, 3 м'],
      ['2', 'Отвод "45°"'],
    ]);
  });
});

describe('демо-сценарии', () => {
  it('описание есть у каждого сценария', () => {
    expect(SCENARIOS.map((scenario) => scenario.key)).toEqual([...SCENARIO_KEYS]);
  });

  it('дают ожидаемые состояния заявки', () => {
    expect(Object.fromEntries(SCENARIO_KEYS.map((key) => [key, summary(key)]))).toEqual({
      received: { status: 'received', payment: 'not_invoiced', priced: '0/10', total: 0, final: false },
      matching: { status: 'matching', payment: 'not_invoiced', priced: '4/10', total: 5_473_400, final: false },
      offer_partial: { status: 'offer_partial', payment: 'awaiting_payment', priced: '9/10', total: 13_178_600, final: false },
      offer_ready: { status: 'offer_ready', payment: 'awaiting_payment', priced: '10/10', total: 13_758_600, final: true },
      item_unavailable: { status: 'offer_ready', payment: 'awaiting_payment', priced: '9/10', total: 13_178_600, final: true },
      paid: { status: 'offer_ready', payment: 'paid', priced: '10/10', total: 13_758_600, final: true },
      fulfillment: { status: 'fulfillment', payment: 'paid', priced: '10/10', total: 13_758_600, final: true },
      shipped: { status: 'shipped', payment: 'paid', priced: '10/10', total: 13_758_600, final: true },
      completed: { status: 'completed', payment: 'paid', priced: '10/10', total: 13_758_600, final: true },
      cancelled: { status: 'cancelled', payment: 'not_invoiced', priced: '9/10', total: 13_178_600, final: false },
    });
  });

  it('исходное состояние повторяет материалы: счёт DEMO-853933 на 9 позиций', () => {
    const { invoices, items } = build('offer_partial');
    expect(invoices).toHaveLength(1);
    expect(invoices[0]).toMatchObject({ number: 'DEMO-853933', status: 'issued', totalKopecks: 13_178_600 });
    expect(invoices[0]?.positions).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(items[9]).toMatchObject({ status: 'pending', supplierName: null, unitPriceKopecks: null, lineTotalKopecks: null });
  });

  it('при полном подборе старый счёт аннулирован, новый его заменяет', () => {
    const { invoices } = build('offer_ready');
    expect(invoices.map((invoice) => [invoice.number, invoice.status, invoice.replacesNumber])).toEqual([
      ['DEMO-853933', 'void', null],
      ['DEMO-853933-2', 'issued', 'DEMO-853933'],
    ]);
  });

  it('сумма каждого счёта равна сумме его строк', () => {
    for (const key of SCENARIO_KEYS) {
      const { invoices, items } = build(key);
      for (const invoice of invoices) {
        const lines = items.filter((item) => invoice.positions.includes(item.position));
        expect(lines.every((item) => item.status === 'matched'), `${key}: в счёте только подобранные`).toBe(true);
        expect(lines.reduce((acc, item) => acc + (item.lineTotalKopecks ?? 0), 0)).toBe(invoice.totalKopecks);
      }
    }
  });

  it('журнал идёт по времени, заканчивается в прошлом и приводит к текущему статусу', () => {
    for (const key of SCENARIO_KEYS) {
      const { events, status, receivedAt } = build(key);
      const times = events.map((event) => event.at.getTime());

      expect(times, key).toEqual([...times].sort((a, b) => a - b));
      expect(times[0]).toBe(receivedAt.getTime());
      expect(Math.max(...times), key).toBeLessThan(now.getTime());
      expect(events.filter((event) => event.status !== null).at(-1)?.status, key).toBe(status);
    }
  });
});
