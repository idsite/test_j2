/**
 * Модель статусов заявки. Чистые функции без зависимостей — их проверяют юнит-тесты.
 *
 * Три независимые оси:
 *  - обработка заявки (OrderStatus) — что делает торговая компания;
 *  - оплата (PaymentStatus) — выводится из счетов, отдельным статусом не хранится;
 *  - позиция (ItemStatus) — подбор конкретной строки.
 */

export const ORDER_STATUSES = [
  'received',
  'matching',
  'offer_partial',
  'offer_ready',
  'fulfillment',
  'shipped',
  'completed',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ['not_invoiced', 'awaiting_payment', 'partially_paid', 'paid'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const ITEM_STATUSES = ['pending', 'matched', 'unavailable'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const INVOICE_STATUSES = ['issued', 'paid', 'void'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

/** Действия сотрудника, которые двигают заявку по цепочке. */
export const ORDER_ACTIONS = [
  'start_matching',
  'publish_offer',
  'start_fulfillment',
  'ship',
  'complete',
  'cancel',
] as const;
export type OrderAction = (typeof ORDER_ACTIONS)[number];

export interface OrderFacts {
  status: OrderStatus;
  matchedCount: number;
  pendingCount: number;
  paymentStatus: PaymentStatus;
}

export type ActionDecision = { allowed: true; to: OrderStatus } | { allowed: false; reason: string };

const allow = (to: OrderStatus): ActionDecision => ({ allowed: true, to });
const deny = (reason: string): ActionDecision => ({ allowed: false, reason });

/** Статусы, в которых сотрудник может менять подбор позиций. */
const ITEM_EDITABLE: readonly OrderStatus[] = ['matching', 'offer_partial', 'offer_ready'];
/** Статусы, в которых предложение уже отправлено покупателю и счёт должен соответствовать подбору. */
const OFFER_PUBLISHED: readonly OrderStatus[] = ['offer_partial', 'offer_ready'];
/** Отменить заявку можно, пока она не ушла в комплектацию. */
const CANCELLABLE: readonly OrderStatus[] = ['received', 'matching', 'offer_partial', 'offer_ready'];

export function canEditItems(status: OrderStatus): boolean {
  return ITEM_EDITABLE.includes(status);
}

export function isOfferPublished(status: OrderStatus): boolean {
  return OFFER_PUBLISHED.includes(status);
}

/** Предложение частичное, пока хотя бы одна позиция ожидает подбора. */
export function offerStatusFor(pendingCount: number): 'offer_partial' | 'offer_ready' {
  return pendingCount > 0 ? 'offer_partial' : 'offer_ready';
}

/** Единственное место, где описаны разрешённые переходы и их условия. */
export function decideAction(action: OrderAction, facts: OrderFacts): ActionDecision {
  const { status, matchedCount, pendingCount, paymentStatus } = facts;

  switch (action) {
    case 'start_matching':
      return status === 'received' ? allow('matching') : deny('Взять в работу можно только новую заявку.');

    case 'publish_offer':
      if (status !== 'matching') return deny('Предложение отправляют из статуса «Подбор товаров».');
      if (matchedCount === 0) return deny('Нужна хотя бы одна подобранная позиция.');
      return allow(offerStatusFor(pendingCount));

    case 'start_fulfillment':
      if (status === 'offer_partial') return deny('Сначала обработайте все позиции заявки.');
      if (status !== 'offer_ready') return deny('В комплектацию передают заявку с готовым предложением.');
      if (paymentStatus !== 'paid') return deny('Нужна полная оплата счёта.');
      return allow('fulfillment');

    case 'ship':
      return status === 'fulfillment' ? allow('shipped') : deny('Отгрузить можно заказ, который в комплектации.');

    case 'complete':
      return status === 'shipped' ? allow('completed') : deny('Завершить можно только отгруженный заказ.');

    case 'cancel':
      if (!CANCELLABLE.includes(status)) return deny('Отменить заявку можно до передачи в комплектацию.');
      if (paymentStatus === 'paid' || paymentStatus === 'partially_paid') {
        return deny('По заявке есть оплата: отмена идёт через возврат (вне прототипа).');
      }
      return allow('cancelled');
  }
}

export interface ActionAvailability {
  action: OrderAction;
  allowed: boolean;
  /** Почему действие сейчас недоступно. */
  reason: string | null;
}

/**
 * Действия, осмысленные в текущем статусе, с признаком доступности.
 * Действия из других этапов не показываем вовсе, чтобы не шуметь в интерфейсе.
 */
export function availableActions(facts: OrderFacts): ActionAvailability[] {
  const relevant: Record<OrderStatus, OrderAction[]> = {
    received: ['start_matching', 'cancel'],
    matching: ['publish_offer', 'cancel'],
    offer_partial: ['start_fulfillment', 'cancel'],
    offer_ready: ['start_fulfillment', 'cancel'],
    fulfillment: ['ship'],
    shipped: ['complete'],
    completed: [],
    cancelled: [],
  };

  return relevant[facts.status].map((action) => {
    const decision = decideAction(action, facts);
    return { action, allowed: decision.allowed, reason: decision.allowed ? null : decision.reason };
  });
}
