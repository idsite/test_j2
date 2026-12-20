import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import {
  ITEM_STATUSES,
  ORDER_ACTIONS,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type ItemStatus,
  type OrderAction,
  type OrderStatus,
  type PaymentStatus,
} from '../order-status.machine.js';
import { OrderDto } from './order.dto.js';

export const EVENT_KINDS = [
  'status_changed',
  'item_matched',
  'item_unavailable',
  'item_reset',
  'invoice_issued',
  'invoice_voided',
  'invoice_paid',
] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

/** Переходы, которые сотрудник запускает кнопкой. Отправка предложения — отдельный эндпоинт. */
export const TRANSITION_ACTIONS = ORDER_ACTIONS.filter(
  (action): action is Exclude<OrderAction, 'publish_offer'> => action !== 'publish_offer',
);
export type TransitionAction = (typeof TRANSITION_ACTIONS)[number];

export class OrderEventDto {
  @ApiProperty({ type: 'integer' }) id: number;
  @ApiProperty({ enum: EVENT_KINDS, enumName: 'EventKind' }) kind: EventKind;
  @ApiProperty({ enum: ORDER_STATUSES, enumName: 'OrderStatus', nullable: true }) status: OrderStatus | null;
  @ApiProperty() message: string;
  @ApiProperty({ format: 'date-time' }) at: string;
}

export class ActionAvailabilityDto {
  @ApiProperty({ enum: ORDER_ACTIONS, enumName: 'OrderAction' }) action: OrderAction;
  @ApiProperty() allowed: boolean;
  @ApiProperty({ type: String, nullable: true, description: 'Почему действие сейчас недоступно.' })
  reason: string | null;
}

/** Заявка для сотрудника: всё, что видит покупатель, плюс журнал и доступные действия. */
export class AdminOrderDto extends OrderDto {
  @ApiProperty({ type: [OrderEventDto] }) events: OrderEventDto[];
  @ApiProperty({ type: [ActionAvailabilityDto], description: 'Действия текущего этапа с признаком доступности.' })
  actions: ActionAvailabilityDto[];
  @ApiProperty({ description: 'Можно ли сейчас менять подбор позиций.' }) itemsEditable: boolean;
  @ApiProperty({ type: 'array', items: { type: 'integer' }, description: 'Позиции из оплаченных счетов: их менять нельзя.' })
  lockedItemIds: number[];
  @ApiProperty({ type: String, nullable: true }) demoScenarioKey: string | null;
}

export class AdminOrderListItemDto {
  @ApiProperty() number: string;
  @ApiProperty() payerName: string;
  @ApiProperty({ enum: ORDER_STATUSES, enumName: 'OrderStatus' }) status: OrderStatus;
  @ApiProperty({ enum: PAYMENT_STATUSES, enumName: 'PaymentStatus' }) paymentStatus: PaymentStatus;
  @ApiProperty({ type: 'integer' }) totalCount: number;
  @ApiProperty({ type: 'integer' }) pricedCount: number;
  @ApiProperty({ type: 'integer' }) pendingCount: number;
  @ApiProperty({ type: 'integer' }) pricedTotalKopecks: number;
  @ApiProperty({ format: 'date-time' }) receivedAt: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: string;
}

export class TransitionDto {
  @ApiProperty({ enum: TRANSITION_ACTIONS, enumName: 'TransitionAction' })
  @IsIn(TRANSITION_ACTIONS)
  action: TransitionAction;

  @ApiPropertyOptional({ description: 'Причина — обязательна для отмены.', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class UpdateItemDto {
  @ApiProperty({
    enum: ITEM_STATUSES,
    enumName: 'ItemStatus',
    description: 'matched — подобран товар (нужны supplierName и unitPriceKopecks); unavailable — предложить не можем; pending — вернуть в подбор.',
  })
  @IsIn(ITEM_STATUSES)
  status: ItemStatus;

  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  supplierName?: string;

  @ApiPropertyOptional({ maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  supplierSku?: string;

  @ApiPropertyOptional({ type: 'integer', minimum: 1, description: 'Цена за единицу в копейках.' })
  @IsOptional()
  @IsInt()
  @Min(1)
  unitPriceKopecks?: number;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  shippingEta?: string;

  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}
