import type { Prisma } from '../generated/prisma/client.js';
import type { AdminOrderDto, AdminOrderListItemDto, OrderEventDto } from './dto/admin.dto.js';
import type { InvoiceDto, OrderDto, OrderItemDto } from './dto/order.dto.js';
import { computeTotals, derivePaymentStatus } from './order-calc.js';
import { availableActions, canEditItems, type OrderFacts } from './order-status.machine.js';

/** Всё, что нужно для ответа по заявке, одним запросом. */
export const ORDER_INCLUDE = {
  customer: true,
  items: { orderBy: { position: 'asc' } },
  invoices: { orderBy: { id: 'asc' }, include: { lines: { orderBy: { position: 'asc' } } } },
  events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.OrderInclude;

export type OrderRecord = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;
export type InvoiceRecord = OrderRecord['invoices'][number];

export function factsOf(order: OrderRecord): OrderFacts {
  return {
    status: order.status,
    matchedCount: order.items.filter((item) => item.status === 'matched').length,
    pendingCount: order.items.filter((item) => item.status === 'pending').length,
    paymentStatus: derivePaymentStatus(order.invoices, order.items),
  };
}

/** Позиции, вошедшие в оплаченные счета: их состав и цену менять уже нельзя. */
export function paidItemIds(order: OrderRecord): Set<number> {
  return new Set(
    order.invoices
      .filter((invoice) => invoice.status === 'paid')
      .flatMap((invoice) => invoice.lines.map((line) => line.orderItemId)),
  );
}

function toItemDto(item: OrderRecord['items'][number]): OrderItemDto {
  return {
    id: item.id,
    position: item.position,
    clientName: item.clientName,
    quantity: item.quantity.toNumber(),
    unit: item.unit,
    status: item.status,
    supplierName: item.supplierName,
    supplierSku: item.supplierSku,
    unitPriceKopecks: item.unitPriceKopecks,
    lineTotalKopecks: item.lineTotalKopecks,
    shippingEta: item.shippingEta,
    note: item.note,
  };
}

function toInvoiceDto(invoice: InvoiceRecord): InvoiceDto {
  return {
    id: invoice.id,
    number: invoice.number,
    status: invoice.status,
    totalKopecks: invoice.totalKopecks,
    issuedAt: invoice.issuedAt.toISOString(),
    paidAt: invoice.paidAt?.toISOString() ?? null,
    replacesNumber: invoice.replacesNumber,
    isTraining: invoice.isTraining,
    note: invoice.note,
    itemPositions: invoice.lines.map((line) => line.position),
  };
}

function toEventDto(event: OrderRecord['events'][number]): OrderEventDto {
  return {
    id: event.id,
    kind: event.kind,
    status: event.status,
    message: event.message,
    at: event.createdAt.toISOString(),
  };
}

export function toOrderDto(order: OrderRecord): OrderDto {
  return {
    number: order.number,
    status: order.status,
    paymentStatus: derivePaymentStatus(order.invoices, order.items),
    currency: order.currency,
    receivedAt: order.receivedAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    cancelReason: order.cancelReason,
    payer: {
      name: order.customer.name,
      inn: order.customer.inn,
      kpp: order.customer.kpp,
      address: order.customer.address,
      email: order.customer.email,
      isFictional: order.customer.isFictional,
      note: order.customer.note,
    },
    items: order.items.map(toItemDto),
    invoices: order.invoices.filter((invoice) => invoice.status !== 'void').map(toInvoiceDto),
    totals: computeTotals(order.status, order.items, order.invoices),
    history: order.events
      .filter((event) => event.kind === 'status_changed' && event.status !== null)
      .map((event) => ({ status: event.status!, at: event.createdAt.toISOString() })),
  };
}

export function toAdminOrderDto(order: OrderRecord): AdminOrderDto {
  return {
    ...toOrderDto(order),
    // Сотруднику показываем и аннулированные счета.
    invoices: order.invoices.map(toInvoiceDto),
    events: order.events.map(toEventDto),
    actions: availableActions(factsOf(order)),
    itemsEditable: canEditItems(order.status),
    lockedItemIds: [...paidItemIds(order)],
    demoScenarioKey: order.demoScenarioKey,
  };
}

export function toAdminListItemDto(order: OrderRecord): AdminOrderListItemDto {
  const totals = computeTotals(order.status, order.items, order.invoices);
  return {
    number: order.number,
    payerName: order.customer.name,
    status: order.status,
    paymentStatus: derivePaymentStatus(order.invoices, order.items),
    totalCount: totals.totalCount,
    pricedCount: totals.pricedCount,
    pendingCount: totals.pendingCount,
    pricedTotalKopecks: totals.pricedTotalKopecks,
    receivedAt: order.receivedAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}
