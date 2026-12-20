import type { InvoiceStatus, ItemStatus, OrderStatus, PaymentStatus } from './order-status.machine.js';

export interface CalcItem {
  status: ItemStatus;
  lineTotalKopecks: number | null;
}

export interface CalcInvoice {
  status: InvoiceStatus;
  totalKopecks: number;
}

export interface OrderTotals {
  totalCount: number;
  /** Подобранные позиции с ценой. */
  pricedCount: number;
  pendingCount: number;
  unavailableCount: number;
  /** Сумма по подобранным позициям. Позиции без предложения в неё не входят. */
  pricedTotalKopecks: number;
  paidTotalKopecks: number;
  /** Сумма неоплаченных счетов. */
  dueTotalKopecks: number;
  /** Итог окончательный: предложение отправлено и ни одна позиция не ждёт подбора. */
  isFinal: boolean;
}

/** Сумма строки в копейках. Количество может быть дробным (метры, килограммы). */
export function lineTotalKopecks(quantity: number, unitPriceKopecks: number): number {
  return Math.round(quantity * unitPriceKopecks);
}

/**
 * Оплата заявки выводится из счетов; аннулированные не учитываются.
 * Это статус всей заявки, а не отдельного счёта: пока часть позиций подбирается, оплаченный счёт покрывает
 * не весь заказ, и «оплачено» обещало бы лишнее — на оставшиеся позиции ещё будет счёт.
 */
export function derivePaymentStatus(
  invoices: readonly CalcInvoice[],
  items: readonly Pick<CalcItem, 'status'>[],
): PaymentStatus {
  const hasPaid = invoices.some((invoice) => invoice.status === 'paid');
  const hasUnpaid = invoices.some((invoice) => invoice.status === 'issued');
  const hasPending = items.some((item) => item.status === 'pending');

  if (hasPaid && (hasUnpaid || hasPending)) return 'partially_paid';
  if (hasPaid) return 'paid';
  if (hasUnpaid) return 'awaiting_payment';
  return 'not_invoiced';
}

const sum = (values: readonly number[]): number => values.reduce((acc, value) => acc + value, 0);

export function computeTotals(
  status: OrderStatus,
  items: readonly CalcItem[],
  invoices: readonly CalcInvoice[],
): OrderTotals {
  const matched = items.filter((item) => item.status === 'matched');
  const pendingCount = items.filter((item) => item.status === 'pending').length;
  const offerNotSentYet = status === 'received' || status === 'matching';

  return {
    totalCount: items.length,
    pricedCount: matched.length,
    pendingCount,
    unavailableCount: items.filter((item) => item.status === 'unavailable').length,
    pricedTotalKopecks: sum(matched.map((item) => item.lineTotalKopecks ?? 0)),
    paidTotalKopecks: sum(invoices.filter((i) => i.status === 'paid').map((i) => i.totalKopecks)),
    dueTotalKopecks: sum(invoices.filter((i) => i.status === 'issued').map((i) => i.totalKopecks)),
    isFinal: pendingCount === 0 && !offerNotSentYet,
  };
}
