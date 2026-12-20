import { ApiProperty } from '@nestjs/swagger';
import {
  INVOICE_STATUSES,
  ITEM_STATUSES,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type InvoiceStatus,
  type ItemStatus,
  type OrderStatus,
  type PaymentStatus,
} from '../order-status.machine.js';

/*
 * Ответы API описаны явно через @ApiProperty: из них генерируется OpenAPI-схема,
 * а из неё — типы для фронтендов (packages/api-client).
 */

const nullableString = { type: String, nullable: true } as const;
const nullableInt = { type: 'integer', nullable: true } as const;

export class PayerDto {
  @ApiProperty() name: string;
  @ApiProperty() inn: string;
  @ApiProperty(nullableString) kpp: string | null;
  @ApiProperty() address: string;
  @ApiProperty() email: string;
  @ApiProperty({ description: 'Реквизиты вымышленные (учебные данные).' }) isFictional: boolean;
  @ApiProperty(nullableString) note: string | null;
}

export class OrderItemDto {
  @ApiProperty({ type: 'integer' }) id: number;
  @ApiProperty({ type: 'integer', description: 'Номер строки в заявке клиента.' }) position: number;
  @ApiProperty({ description: 'Наименование из заявки клиента.' }) clientName: string;
  @ApiProperty() quantity: number;
  @ApiProperty() unit: string;
  @ApiProperty({ enum: ITEM_STATUSES, enumName: 'ItemStatus' }) status: ItemStatus;
  @ApiProperty({ ...nullableString, description: 'Предложенный товар поставщика.' }) supplierName: string | null;
  @ApiProperty(nullableString) supplierSku: string | null;
  @ApiProperty({ ...nullableInt, description: 'Цена за единицу в копейках; null, пока позиция не подобрана.' })
  unitPriceKopecks: number | null;
  @ApiProperty(nullableInt) lineTotalKopecks: number | null;
  @ApiProperty(nullableString) shippingEta: string | null;
  @ApiProperty({ ...nullableString, description: 'Комментарий, например причина, по которой товар недоступен.' })
  note: string | null;
}

export class InvoiceDto {
  @ApiProperty({ type: 'integer' }) id: number;
  @ApiProperty() number: string;
  @ApiProperty({ enum: INVOICE_STATUSES, enumName: 'InvoiceStatus' }) status: InvoiceStatus;
  @ApiProperty({ type: 'integer' }) totalKopecks: number;
  @ApiProperty({ format: 'date-time' }) issuedAt: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) paidAt: string | null;
  @ApiProperty({ ...nullableString, description: 'Номер счёта, который заменён этим.' })
  replacesNumber: string | null;
  @ApiProperty() isTraining: boolean;
  @ApiProperty(nullableString) note: string | null;
  @ApiProperty({ type: 'array', items: { type: 'integer' }, description: 'Номера позиций заявки, вошедших в счёт.' })
  itemPositions: number[];
}

export class TotalsDto {
  @ApiProperty({ type: 'integer' }) totalCount: number;
  @ApiProperty({ type: 'integer', description: 'Сколько позиций подобрано и оценено.' }) pricedCount: number;
  @ApiProperty({ type: 'integer' }) pendingCount: number;
  @ApiProperty({ type: 'integer' }) unavailableCount: number;
  @ApiProperty({ type: 'integer', description: 'Сумма по подобранным позициям, копейки.' })
  pricedTotalKopecks: number;
  @ApiProperty({ type: 'integer' }) paidTotalKopecks: number;
  @ApiProperty({ type: 'integer', description: 'Сумма неоплаченных счетов, копейки.' }) dueTotalKopecks: number;
  @ApiProperty({ description: 'Итог окончательный: предложение отправлено и ни одна позиция не ждёт подбора.' })
  isFinal: boolean;
}

export class StatusHistoryEntryDto {
  @ApiProperty({ enum: ORDER_STATUSES, enumName: 'OrderStatus' }) status: OrderStatus;
  @ApiProperty({ format: 'date-time' }) at: string;
}

/** Заявка глазами покупателя. */
export class OrderDto {
  @ApiProperty() number: string;
  @ApiProperty({ enum: ORDER_STATUSES, enumName: 'OrderStatus', description: 'Статус обработки заявки.' })
  status: OrderStatus;
  @ApiProperty({
    enum: PAYMENT_STATUSES,
    enumName: 'PaymentStatus',
    description: 'Статус оплаты всей заявки, выводится из счетов. partially_paid — есть оплаченный счёт, но часть заказа не оплачена: выставлен ещё один счёт или позиции ещё подбираются.',
  })
  paymentStatus: PaymentStatus;
  @ApiProperty() currency: string;
  @ApiProperty({ format: 'date-time' }) receivedAt: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: string;
  @ApiProperty(nullableString) cancelReason: string | null;
  @ApiProperty({ type: PayerDto }) payer: PayerDto;
  @ApiProperty({ type: [OrderItemDto] }) items: OrderItemDto[];
  @ApiProperty({ type: [InvoiceDto], description: 'Действующие счета; аннулированные покупателю не показываем.' })
  invoices: InvoiceDto[];
  @ApiProperty({ type: TotalsDto }) totals: TotalsDto;
  @ApiProperty({ type: [StatusHistoryEntryDto], description: 'Когда заявка переходила в каждый статус.' })
  history: StatusHistoryEntryDto[];
}
