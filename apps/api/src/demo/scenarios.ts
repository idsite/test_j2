import { invoiceNumberFor } from '../config/seller.js';
import type { InvoiceStatus, ItemStatus, OrderStatus } from '../orders/order-status.machine.js';
import type { Materials, MaterialsItem } from './materials.js';

/**
 * Готовые состояния заявки для демонстрации интерфейса.
 * Каждый сценарий — полный снимок: позиции, счета и журнал с правдоподобными датами.
 * Чистая функция от учебных данных и текущего времени.
 */

export const SCENARIO_KEYS = [
  'received',
  'matching',
  'offer_partial',
  'offer_ready',
  'item_unavailable',
  'paid',
  'fulfillment',
  'shipped',
  'completed',
  'cancelled',
] as const;
export type ScenarioKey = (typeof SCENARIO_KEYS)[number];

/** Состояние из materials/: с него стартует прототип. */
export const BASE_SCENARIO: ScenarioKey = 'offer_partial';

export interface ScenarioMeta {
  key: ScenarioKey;
  title: string;
  description: string;
}

export const SCENARIOS: readonly ScenarioMeta[] = [
  {
    key: 'received',
    title: 'Заявка принята',
    description: 'Заявка только что поступила: позиции ещё не подбирали, счёта нет.',
  },
  {
    key: 'matching',
    title: 'Идёт подбор',
    description: 'Подобраны 4 позиции из 10, предложение не отправлено, счёта нет.',
  },
  {
    key: 'offer_partial',
    title: 'Частичное предложение',
    description: 'Исходные учебные данные: 9 из 10 подобраны, счёт на 131 786 ₽ не оплачен.',
  },
  {
    key: 'offer_ready',
    title: 'Полное предложение',
    description: 'Подобраны все 10 позиций, счёт перевыпущен на 137 586 ₽ и ждёт оплаты.',
  },
  {
    key: 'item_unavailable',
    title: 'Позиция недоступна',
    description: 'Десятую позицию предложить не можем: итог окончательный, 131 786 ₽.',
  },
  {
    key: 'paid',
    title: 'Оплачено',
    description: 'Счёт оплачен, заказ ещё не передан в комплектацию.',
  },
  {
    key: 'fulfillment',
    title: 'Готовим к отгрузке',
    description: 'Оплата получена, заказ комплектуется.',
  },
  {
    key: 'shipped',
    title: 'Отгружено',
    description: 'Заказ отгружен покупателю.',
  },
  {
    key: 'completed',
    title: 'Выполнена',
    description: 'Заявка закрыта: товар получен.',
  },
  {
    key: 'cancelled',
    title: 'Отменена',
    description: 'Заявка отменена на этапе частичного предложения, счёт аннулирован.',
  },
];

export type ScenarioEventKind =
  | 'status_changed'
  | 'item_matched'
  | 'item_unavailable'
  | 'invoice_issued'
  | 'invoice_voided'
  | 'invoice_paid';

export interface ScenarioItem {
  position: number;
  clientName: string;
  quantity: number;
  unit: string;
  status: ItemStatus;
  supplierName: string | null;
  supplierSku: string | null;
  unitPriceKopecks: number | null;
  lineTotalKopecks: number | null;
  shippingEta: string | null;
  note: string | null;
}

export interface ScenarioInvoice {
  number: string;
  status: InvoiceStatus;
  issuedAt: Date;
  paidAt: Date | null;
  voidedAt: Date | null;
  replacesNumber: string | null;
  /** Позиции заявки, вошедшие в счёт. */
  positions: number[];
  totalKopecks: number;
}

export interface ScenarioEvent {
  kind: ScenarioEventKind;
  status: OrderStatus | null;
  message: string;
  at: Date;
}

export interface ScenarioState {
  key: ScenarioKey;
  status: OrderStatus;
  cancelReason: string | null;
  receivedAt: Date;
  items: ScenarioItem[];
  invoices: ScenarioInvoice[];
  events: ScenarioEvent[];
}

/**
 * В учебных данных у десятой позиции нет предложения. Для сценариев «всё подобрано»
 * нужен товар и цена — они выдуманы для демонстрации и в materials/ отсутствуют.
 */
export const DEMO_LAST_ITEM_MATCH = {
  supplierName: 'Тройник ПВХ для наружной канализации DN160/110, 45°',
  supplierSku: 'DEMO-010',
  unitPriceKopecks: 145_000,
  shippingEta: '5-7 рабочих дней после оплаты',
} as const;

export const UNAVAILABLE_NOTE = 'Этого товара сейчас нет у наших поставщиков.';
export const CANCEL_REASON = 'Покупатель сообщил, что заявка больше не актуальна.';

const HOUR = 60 * 60 * 1000;

/** Каноническая шкала: через сколько часов после получения заявки наступает каждое событие. */
const AT = {
  received: 0,
  matching: 2,
  firstMatches: 5,
  offerPartial: 26,
  cancelled: 30,
  offerReady: 50,
  paid: 74,
  fulfillment: 76,
  shipped: 170,
  completed: 218,
} as const;

/** Последнее событие сценария случилось полчаса назад — так даты в интерфейсе выглядят живыми. */
const SINCE_LAST_EVENT = 0.5;

const money = (kopecks: number): string =>
  `${new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .format(kopecks / 100)
    .replace(/[\u00a0\u202f]/g, ' ')} руб.`;

function pendingItem(source: MaterialsItem): ScenarioItem {
  return {
    position: source.id,
    clientName: source.clientName,
    quantity: source.quantity,
    unit: source.unit,
    status: 'pending',
    supplierName: null,
    supplierSku: null,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
    shippingEta: null,
    note: null,
  };
}

function itemFromMaterials(source: MaterialsItem): ScenarioItem {
  if (source.status !== 'matched') return pendingItem(source);
  return {
    ...pendingItem(source),
    status: 'matched',
    supplierName: source.supplierName,
    supplierSku: source.supplierSku,
    unitPriceKopecks: source.unitPriceKopecks,
    lineTotalKopecks: source.lineTotalKopecks,
    shippingEta: source.shippingEta,
  };
}

function withDemoMatch(item: ScenarioItem): ScenarioItem {
  return {
    ...item,
    status: 'matched',
    ...DEMO_LAST_ITEM_MATCH,
    lineTotalKopecks: Math.round(item.quantity * DEMO_LAST_ITEM_MATCH.unitPriceKopecks),
    note: null,
  };
}

const matchedPositions = (items: ScenarioItem[]): number[] =>
  items.filter((item) => item.status === 'matched').map((item) => item.position);

const totalOf = (items: ScenarioItem[], positions: number[]): number =>
  items
    .filter((item) => positions.includes(item.position))
    .reduce((acc, item) => acc + (item.lineTotalKopecks ?? 0), 0);

export function buildScenario(key: ScenarioKey, materials: Materials, now: Date): ScenarioState {
  // Часы от получения заявки до последнего события сценария.
  const lastEventAt: Record<ScenarioKey, number> = {
    received: AT.received,
    matching: AT.firstMatches,
    offer_partial: AT.offerPartial,
    offer_ready: AT.offerReady,
    item_unavailable: AT.offerReady,
    paid: AT.paid,
    fulfillment: AT.fulfillment,
    shipped: AT.shipped,
    completed: AT.completed,
    cancelled: AT.cancelled,
  };

  const receivedAt = new Date(now.getTime() - (lastEventAt[key] + SINCE_LAST_EVENT) * HOUR);
  const at = (hours: number): Date => new Date(receivedAt.getTime() + hours * HOUR);

  const baseItems = materials.items.map(itemFromMaterials);
  const lastPending = baseItems.find((item) => item.status === 'pending');
  const firstInvoiceNumber = materials.invoice.number;
  const reissuedInvoiceNumber = invoiceNumberFor(materials.number, 1);

  const events: ScenarioEvent[] = [
    { kind: 'status_changed', status: 'received', message: 'Заявка получена из учётной системы.', at: at(AT.received) },
  ];
  const push = (kind: ScenarioEventKind, hours: number, message: string, status: OrderStatus | null = null): void => {
    events.push({ kind, status, message, at: at(hours) });
  };

  const state = (status: OrderStatus, items: ScenarioItem[], invoices: ScenarioInvoice[] = []): ScenarioState => ({
    key,
    status,
    cancelReason: status === 'cancelled' ? CANCEL_REASON : null,
    receivedAt,
    items,
    invoices,
    events,
  });

  // 1. Заявка принята: предложений ещё нет.
  if (key === 'received') {
    return state('received', materials.items.map(pendingItem));
  }

  push('status_changed', AT.matching, 'Заявка взята в работу.', 'matching');

  // 2. Идёт подбор: готовы первые четыре позиции, предложение не отправлено.
  if (key === 'matching') {
    const items = baseItems.map((item) => (item.position <= 4 ? item : withoutMatch(item)));
    push('item_matched', AT.firstMatches, `Подобраны позиции: ${matchedPositions(items).join(', ')}.`);
    return state('matching', items);
  }

  // 3. Частичное предложение — состояние из materials/.
  const basePositions = matchedPositions(baseItems);
  const baseTotal = totalOf(baseItems, basePositions);
  const firstInvoice: ScenarioInvoice = {
    number: firstInvoiceNumber,
    status: 'issued',
    issuedAt: at(AT.offerPartial),
    paidAt: null,
    voidedAt: null,
    replacesNumber: null,
    positions: basePositions,
    totalKopecks: baseTotal,
  };

  push('item_matched', AT.firstMatches, `Подобраны позиции: ${basePositions.join(', ')}.`);
  push(
    'status_changed',
    AT.offerPartial,
    `Предложение отправлено покупателю: ${basePositions.length} из ${baseItems.length} позиций.`,
    'offer_partial',
  );
  push('invoice_issued', AT.offerPartial, `Выставлен счёт ${firstInvoiceNumber} на ${money(baseTotal)}`);

  if (key === 'offer_partial') {
    return state('offer_partial', baseItems, [firstInvoice]);
  }

  if (key === 'cancelled') {
    push('invoice_voided', AT.cancelled, `Счёт ${firstInvoiceNumber} аннулирован: заявка отменена.`);
    push('status_changed', AT.cancelled, `Заявка отменена. Причина: ${CANCEL_REASON}`, 'cancelled');
    return state('cancelled', baseItems, [{ ...firstInvoice, status: 'void', voidedAt: at(AT.cancelled) }]);
  }

  // 5. Последнюю позицию предложить не можем: счёт прежний, итог окончательный.
  if (key === 'item_unavailable') {
    const items = baseItems.map((item) =>
      item.position === lastPending?.position
        ? { ...item, status: 'unavailable' as const, note: UNAVAILABLE_NOTE }
        : item,
    );
    push('item_unavailable', AT.offerReady, `Позиция ${lastPending?.position}: товар недоступен у поставщиков.`);
    push('status_changed', AT.offerReady, 'Все позиции обработаны, предложение готово.', 'offer_ready');
    return state('offer_ready', items, [firstInvoice]);
  }

  // 4. Полное предложение: последняя позиция подобрана, неоплаченный счёт перевыпущен.
  const fullItems = baseItems.map((item) => (item.position === lastPending?.position ? withDemoMatch(item) : item));
  const fullPositions = matchedPositions(fullItems);
  const fullTotal = totalOf(fullItems, fullPositions);
  const voidedFirstInvoice: ScenarioInvoice = { ...firstInvoice, status: 'void', voidedAt: at(AT.offerReady) };
  const reissuedInvoice: ScenarioInvoice = {
    number: reissuedInvoiceNumber,
    status: 'issued',
    issuedAt: at(AT.offerReady),
    paidAt: null,
    voidedAt: null,
    replacesNumber: firstInvoiceNumber,
    positions: fullPositions,
    totalKopecks: fullTotal,
  };

  push('item_matched', AT.offerReady, `Подобрана позиция ${lastPending?.position}.`);
  push('invoice_voided', AT.offerReady, `Счёт ${firstInvoiceNumber} аннулирован: состав предложения изменился.`);
  push('invoice_issued', AT.offerReady, `Выставлен счёт ${reissuedInvoiceNumber} на ${money(fullTotal)}`);
  push('status_changed', AT.offerReady, 'Все позиции обработаны, предложение готово.', 'offer_ready');

  if (key === 'offer_ready') {
    return state('offer_ready', fullItems, [voidedFirstInvoice, reissuedInvoice]);
  }

  // 6–9. После оплаты.
  const paidInvoice: ScenarioInvoice = { ...reissuedInvoice, status: 'paid', paidAt: at(AT.paid) };
  const invoices = [voidedFirstInvoice, paidInvoice];
  push('invoice_paid', AT.paid, `Счёт ${reissuedInvoiceNumber} оплачен.`);
  if (key === 'paid') return state('offer_ready', fullItems, invoices);

  push('status_changed', AT.fulfillment, 'Заказ передан в комплектацию.', 'fulfillment');
  if (key === 'fulfillment') return state('fulfillment', fullItems, invoices);

  push('status_changed', AT.shipped, 'Заказ отгружен.', 'shipped');
  if (key === 'shipped') return state('shipped', fullItems, invoices);

  push('status_changed', AT.completed, 'Заявка выполнена.', 'completed');
  return state('completed', fullItems, invoices);
}

function withoutMatch(item: ScenarioItem): ScenarioItem {
  return {
    ...item,
    status: 'pending',
    supplierName: null,
    supplierSku: null,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
    shippingEta: null,
    note: null,
  };
}
