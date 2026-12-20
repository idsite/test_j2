import type { Invoice, Order, OrderItem, OrderStatus } from '@cabinet/api-client';
import { describe, expect, it } from 'vitest';
import { buildOrderView, formatPositions } from './order-view';

/*
 * Проверяем главное, что видит покупатель в каждом состоянии заявки:
 * этапы, нужно ли действие, как объяснён итог. Данные — в форме ответа API.
 */

const TZ = 'Europe/Moscow';
/** Intl ставит неразрывные пробелы — в ожиданиях пишем обычные. */
const plain = (value: string | null): string => (value ?? '').replace(/[\u00a0\u202f]/g, ' ');
const at = (day: number): string => `2026-12-${String(day).padStart(2, '0')}T09:00:00.000Z`;

const matched = (position: number, lineTotalKopecks = 1_000_00): OrderItem => ({
  id: position,
  position,
  clientName: `Позиция клиента ${position}`,
  quantity: 2,
  unit: 'шт.',
  status: 'matched',
  supplierName: `Товар поставщика ${position}`,
  supplierSku: `DEMO-00${position}`,
  unitPriceKopecks: lineTotalKopecks / 2,
  lineTotalKopecks,
  shippingEta: '2-3 рабочих дня после оплаты',
  note: null,
});

const withoutOffer = (position: number, status: 'pending' | 'unavailable'): OrderItem => ({
  ...matched(position),
  status,
  supplierName: null,
  supplierSku: null,
  unitPriceKopecks: null,
  lineTotalKopecks: null,
  shippingEta: null,
  note: status === 'unavailable' ? 'Этого товара сейчас нет у наших поставщиков.' : null,
});

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

function invoice(id: number, positions: number[], overrides: Partial<Invoice> = {}): Invoice {
  return {
    id,
    number: id === 1 ? 'DEMO-853933' : `DEMO-853933-${id}`,
    status: 'issued',
    totalKopecks: positions.length * 1_000_00,
    issuedAt: at(20),
    paidAt: null,
    replacesNumber: null,
    isTraining: true,
    note: 'Учебный счёт. Не для реальных платежей.',
    itemPositions: positions,
    ...overrides,
  };
}

function order(status: OrderStatus, items: OrderItem[], invoices: Invoice[], history: OrderStatus[]): Order {
  const priced = items.filter((item) => item.status === 'matched');
  const pendingCount = items.filter((item) => item.status === 'pending').length;
  const paid = invoices.filter((entry) => entry.status === 'paid');
  const unpaid = invoices.filter((entry) => entry.status === 'issued');
  const sum = (list: Invoice[]): number => list.reduce((acc, entry) => acc + entry.totalKopecks, 0);

  return {
    number: '853933',
    status,
    paymentStatus:
      paid.length && (unpaid.length || pendingCount) ? 'partially_paid' : paid.length ? 'paid' : unpaid.length ? 'awaiting_payment' : 'not_invoiced',
    currency: 'RUB',
    receivedAt: at(18),
    updatedAt: at(22),
    cancelReason: status === 'cancelled' ? 'Заявка больше не актуальна.' : null,
    payer: {
      name: 'ООО Учебный покупатель',
      inn: '0000000000',
      kpp: '000000000',
      address: 'Учебный адрес, дом 0',
      email: 'buyer@example.com',
      isFictional: true,
      note: null,
    },
    items,
    invoices,
    totals: {
      totalCount: items.length,
      pricedCount: priced.length,
      pendingCount,
      unavailableCount: items.filter((item) => item.status === 'unavailable').length,
      pricedTotalKopecks: priced.reduce((acc, item) => acc + (item.lineTotalKopecks ?? 0), 0),
      paidTotalKopecks: sum(paid),
      dueTotalKopecks: sum(unpaid),
      isFinal: pendingCount === 0 && status !== 'received' && status !== 'matching',
    },
    // Каждый следующий статус — на день позже.
    history: history.map((entry, index) => ({ status: entry, at: at(18 + index) })),
  };
}

const nine = range(1, 9).map((position) => matched(position));
const allTen = range(1, 10).map((position) => matched(position));
const nineAndPending = [...nine, withoutOffer(10, 'pending')];

const states = {
  received: order('received', range(1, 10).map((p) => withoutOffer(p, 'pending')), [], ['received']),
  matching: order(
    'matching',
    [...range(1, 4).map((p) => matched(p)), ...range(5, 10).map((p) => withoutOffer(p, 'pending'))],
    [],
    ['received', 'matching'],
  ),
  offerPartial: order('offer_partial', nineAndPending, [invoice(1, range(1, 9))], ['received', 'matching', 'offer_partial']),
  partialPaid: order(
    'offer_partial',
    nineAndPending,
    [invoice(1, range(1, 9), { status: 'paid', paidAt: at(21) })],
    ['received', 'matching', 'offer_partial'],
  ),
  offerReady: order(
    'offer_ready',
    allTen,
    [invoice(2, range(1, 10), { replacesNumber: 'DEMO-853933' })],
    ['received', 'matching', 'offer_partial', 'offer_ready'],
  ),
  itemUnavailable: order(
    'offer_ready',
    [...nine, withoutOffer(10, 'unavailable')],
    [invoice(1, range(1, 9))],
    ['received', 'matching', 'offer_partial', 'offer_ready'],
  ),
  paid: order(
    'offer_ready',
    allTen,
    [invoice(2, range(1, 10), { status: 'paid', paidAt: at(22) })],
    ['received', 'matching', 'offer_partial', 'offer_ready'],
  ),
  surcharge: order(
    'offer_ready',
    allTen,
    [invoice(1, range(1, 9), { status: 'paid', paidAt: at(21) }), invoice(2, [10])],
    ['received', 'matching', 'offer_partial', 'offer_ready'],
  ),
  shipped: order(
    'shipped',
    allTen,
    [invoice(2, range(1, 10), { status: 'paid', paidAt: at(22) })],
    ['received', 'matching', 'offer_ready', 'fulfillment', 'shipped'],
  ),
  completed: order(
    'completed',
    allTen,
    [invoice(2, range(1, 10), { status: 'paid', paidAt: at(22) })],
    ['received', 'matching', 'offer_ready', 'fulfillment', 'shipped', 'completed'],
  ),
  cancelled: order('cancelled', nineAndPending, [], ['received', 'matching', 'offer_partial', 'cancelled']),
};

const view = (state: Order) => buildOrderView(state, { timeZone: TZ });
const steps = (state: Order) => view(state).steps.map((step) => `${step.state}: ${plain(step.caption ?? '—')}`);

describe('этапы обработки', () => {
  it('новая заявка стоит на первом этапе', () => {
    expect(steps(states.received)).toEqual([
      'current: Скоро возьмём в работу',
      'upcoming: —',
      'upcoming: После подбора',
      'upcoming: После оплаты',
      'upcoming: —',
    ]);
  });

  it('во время подбора виден прогресс и что будет дальше', () => {
    expect(steps(states.matching)).toEqual([
      'done: 18 дек.',
      'current: Подобрано 4 из 10',
      'upcoming: После подбора',
      'upcoming: После оплаты',
      'upcoming: —',
    ]);
  });

  it('при частичном предложении подбор отмечен как незавершённый', () => {
    expect(steps(states.offerPartial)).toEqual([
      'done: 18 дек.',
      'partial: 9 из 10, подбор продолжается',
      'current: Частично: 9 из 10',
      'upcoming: После оплаты',
      'upcoming: —',
    ]);
  });

  it('этап предложения показывает оплату, но не подменяет её', () => {
    expect(steps(states.offerReady)[2]).toBe('current: Ждёт оплаты');
    expect(steps(states.surcharge)[2]).toBe('current: Ждёт доплаты');
    expect(steps(states.paid).slice(2, 4)).toEqual(['current: Оплачено', 'upcoming: Следующий шаг']);
  });

  it('после отгрузки и завершения этапы закрываются датами', () => {
    expect(steps(states.shipped)).toEqual([
      'done: 18 дек.',
      'done: 19 дек.',
      'done: 20 дек.',
      'current: Отгружен 22 дек.',
      'upcoming: —',
    ]);
    expect(view(states.completed).steps.every((step) => step.state === 'done')).toBe(true);
  });

  it('отменённая заявка останавливается на этапе, до которого дошла', () => {
    expect(steps(states.cancelled)).toEqual([
      'done: 18 дек.',
      'done: 19 дек.',
      'stopped: Отменена 21 дек.',
      'upcoming: —',
      'upcoming: —',
    ]);
  });
});

describe('нужно ли действие покупателя', () => {
  it('пока идёт работа, от покупателя ничего не требуется', () => {
    for (const state of [states.received, states.matching, states.paid, states.shipped, states.completed]) {
      expect(view(state).action.kind).toBe('none');
    }
    expect(view(states.matching).action.title).toBe('От вас ничего не требуется');
  });

  it('частичный счёт можно оплатить сразу, но это не обязательно', () => {
    const { action, now } = view(states.offerPartial);
    expect(action.kind).toBe('optional');
    expect(plain(action.text)).toContain('В счёте DEMO-853933 на 9 000 ₽ — только подобранные позиции');
    expect(plain(now.text)).toBe(
      'Подобрано 9 из 10 позиций. Ещё 1 позицию подбираем — как только закончим, обновим предложение.',
    );
  });

  it('готовое предложение требует оплаты', () => {
    const { action } = view(states.offerReady);
    expect(action).toMatchObject({ kind: 'required', title: 'Требуется оплата' });
    expect(plain(action.text)).toBe(
      'Оплатите счёт DEMO-853933-2 на 10 000 ₽. После оплаты передадим заказ в комплектацию.',
    );
  });

  it('после частичной оплаты просим только доплату', () => {
    const { action, payment } = view(states.surcharge);
    expect(action).toMatchObject({ kind: 'required', title: 'Требуется доплата' });
    expect(plain(action.text)).toContain('Оплатите счёт DEMO-853933-2 на 1 000 ₽');
    expect(plain(action.text)).toContain('Ранее оплачено 9 000 ₽');
    expect(payment.label).toBe('Оплачено частично');
  });
});

describe('обработка и оплата — отдельные статусы', () => {
  it('у одной и той же стадии обработки оплата может быть разной', () => {
    expect([view(states.offerReady), view(states.paid)].map((v) => [v.process.label, v.payment.label])).toEqual([
      ['Предложение готово', 'Ожидает оплаты'],
      ['Предложение готово', 'Оплачено'],
    ]);
  });

  it('счёт оплачен, но часть позиций подбирается — заявка оплачена частично', () => {
    const { payment, invoices, action, steps: stages } = view(states.partialPaid);
    expect(payment).toEqual({ label: 'Оплачено частично', tone: 'warning' });
    // Сам счёт при этом оплачен полностью, и от покупателя сейчас ничего не нужно.
    expect(plain(invoices[0]?.status.label ?? '')).toBe('Оплачен 21 дек.');
    expect(action).toMatchObject({
      kind: 'none',
      text: 'Подобранные позиции оплачены. Когда подберём оставшиеся, выставим на них отдельный счёт.',
    });
    expect(stages[3]?.caption).toBe('После полной оплаты');
  });

  it('до счёта оплата так и называется — «счёт ещё не выставлен»', () => {
    const { payment, invoices, action } = view(states.matching);
    expect(payment).toEqual({ label: 'Счёт ещё не выставлен', tone: 'neutral' });
    expect(invoices).toEqual([]);
    // Отдельного блока оплаты нет — о будущем счёте говорит плашка действия.
    expect(action.text).toBe('Когда предложение будет готово, здесь появится счёт на оплату.');
  });

  it('отменённой заявке оплата не нужна', () => {
    const { payment, invoices, now, action } = view(states.cancelled);
    expect(payment.label).toBe('Оплата не требуется');
    expect(invoices).toEqual([]);
    expect(now.text).toBe('Причина: Заявка больше не актуальна.');
    expect(action).toMatchObject({ kind: 'none', title: 'Оплата не требуется' });
    expect(action.text).toContain('Счета по заявке аннулированы');
  });
});

describe('итог', () => {
  it('без оценённых позиций суммы нет — и это не «0 ₽»', () => {
    const { totals } = view(states.received);
    expect(totals.amountKopecks).toBeNull();
    expect(totals.note).toBe('Сумма появится, когда мы подберём товары и назначим цены.');
  });

  it('пока позиция подбирается, итог предварительный и объяснено почему', () => {
    const { totals } = view(states.offerPartial);
    expect(totals).toMatchObject({ label: 'Итого по подобранным позициям', amountKopecks: 900_000, preliminary: true });
    expect(plain(totals.scope)).toBe('9 из 10 позиций');
    expect(totals.note).toBe(
      'Сумма предварительная: 1 позиция ещё подбирается и в итог не входит. Когда подберём, итог увеличится на её стоимость, а счёт мы обновим.',
    );
  });

  it('во время подбора итог тоже предварительный', () => {
    const { totals } = view(states.matching);
    expect(totals.preliminary).toBe(true);
    expect(plain(totals.note)).toContain('ещё 6 позиций подбираем');
  });

  it('когда все позиции подобраны, итог окончательный и без оговорок', () => {
    const { totals } = view(states.offerReady);
    expect(totals).toMatchObject({ label: 'Итого', amountKopecks: 1_000_000, preliminary: false, note: null });
    expect(plain(totals.scope)).toBe('10 позиций');
  });

  it('недоступная позиция не входит в окончательный итог', () => {
    const { totals, now } = view(states.itemUnavailable);
    expect(totals).toMatchObject({ label: 'Итого', amountKopecks: 900_000, preliminary: false });
    expect(plain(totals.scope)).toBe('9 из 10 позиций');
    expect(plain(totals.note)).toBe('1 позицию предложить не можем — в итог она не входит.');
    expect(plain(now.text)).toContain('1 позицию предложить не можем');
  });
});

describe('позиции без предложения', () => {
  it('до начала подбора не утверждаем, что подбор идёт', () => {
    const { subtitle, pending } = view(states.received).items;
    expect(subtitle).toBe('Подбор ещё не начат');
    expect(pending.label).toBe('Ожидает подбора');
    expect(pending.price).toBe('Цена появится после подбора');
  });

  it('во время работы позиция «подбирается», а в сводке виден прогресс', () => {
    expect(view(states.matching).items.subtitle).toBe('Подобрано 4 из 10, остальные в работе');
    expect(view(states.offerPartial).items).toMatchObject({
      subtitle: 'Подобрано 9 из 10, остальные в работе',
      pending: { label: 'Подбираем' },
    });
  });

  it('у отменённой заявки подбор остановлен, а не «в работе»', () => {
    const { subtitle, pending } = view(states.cancelled).items;
    expect(subtitle).toBe('Подобрано 9 из 10, подбор остановлен');
    expect(pending.label).toBe('Не подобрано');
    expect(pending.price).not.toContain('появится');
  });

  it('сводка различает полный подбор и недоступные позиции', () => {
    expect(view(states.offerReady).items.subtitle).toBe('Подобраны все позиции: 10');
    expect(view(states.itemUnavailable).items.subtitle).toBe('Подобрано 9 из 10, остальные предложить не можем');
  });
});

describe('счета', () => {
  it('объясняют, какие позиции в счёт не вошли', () => {
    const [entry] = view(states.offerPartial).invoices;
    expect(plain(entry?.coverage ?? '')).toBe('9 позиций: 1–9');
    expect(entry?.notes).toEqual(['Позиция 10 ещё подбирается и в счёт не входит.']);
    expect(entry?.status).toEqual({ label: 'Ожидает оплаты', tone: 'warning' });
  });

  it('перевыпущенный счёт называет тот, который заменил', () => {
    expect(view(states.offerReady).invoices[0]?.notes).toEqual([
      'Заменяет счёт DEMO-853933: состав предложения изменился.',
    ]);
  });

  it('недоступная позиция в счёт не входит', () => {
    expect(view(states.itemUnavailable).invoices[0]?.notes).toEqual([
      'Позиция 10 в счёт не входит: предложить её не можем.',
    ]);
  });

  it('при доплате счёт к оплате идёт первым, и у каждого — свои позиции и статус', () => {
    const invoices = view(states.surcharge).invoices;
    expect(invoices.map((entry) => [entry.invoice.number, plain(entry.status.label)])).toEqual([
      ['DEMO-853933-2', 'Ожидает оплаты'],
      ['DEMO-853933', 'Оплачен 21 дек.'],
    ]);
    expect(invoices[0]?.notes).toEqual(['Позиции 1–9 входят в другой счёт.']);
    expect(invoices[1]?.notes).toEqual(['Позиция 10 входит в другой счёт.']);
  });

  it('оплаченный счёт остаётся в списке — его можно скачать и после оплаты', () => {
    for (const state of [states.paid, states.shipped, states.completed]) {
      const { invoices } = view(state);
      expect(invoices.map((entry) => [entry.invoice.number, plain(entry.status.label)])).toEqual([
        ['DEMO-853933-2', 'Оплачен 22 дек.'],
      ]);
    }
    expect(view(states.completed).action.text).toBe('Счёт остаётся доступным для скачивания.');
  });

  it('статус на счёте: «оплачен» виден всегда, «ожидает оплаты» — только рядом с другим счётом', () => {
    const shown = (state: Order) => view(state).invoices.map((entry) => entry.showStatus);
    expect(shown(states.offerPartial)).toEqual([false]);
    expect(shown(states.offerReady)).toEqual([false]);
    expect(shown(states.paid)).toEqual([true]);
    expect(shown(states.completed)).toEqual([true]);
    expect(shown(states.surcharge)).toEqual([true, true]);
  });

  it('сводка «оплачено / к оплате» нужна, только когда счетов несколько', () => {
    expect(view(states.surcharge).paymentSummary).toEqual({ paidKopecks: 900_000, dueKopecks: 100_000 });
    expect(view(states.offerPartial).paymentSummary).toBeNull();
    expect(view(states.paid).paymentSummary).toBeNull();
  });

  it('оговорка об учебном счёте появляется вместе со счётом', () => {
    expect(view(states.offerPartial).invoiceDisclaimer).toBe('Учебный счёт. Не для реальных платежей.');
    expect(view(states.matching).invoiceDisclaimer).toBeNull();
  });
});

describe('formatPositions', () => {
  it('сворачивает соседние номера в диапазоны', () => {
    expect(formatPositions([1, 2, 3, 4, 5, 6, 7, 8, 9])).toBe('1–9');
    expect(formatPositions([3, 1, 2, 5, 7, 8])).toBe('1–3, 5, 7–8');
    expect(formatPositions([10])).toBe('10');
    expect(formatPositions([])).toBe('');
  });
});
