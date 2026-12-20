import type { EventKind, InvoiceStatus, ItemStatus, OrderAction, OrderStatus, PaymentStatus } from '@cabinet/api-client';
import type { IconName, Tone } from '@cabinet/ui';

/*
 * Формулировки для сотрудника. У покупателя в кабинете они свои:
 * там важнее объяснить, чего ждать, здесь — что сделать.
 */

interface Copy {
  label: string;
  tone: Tone;
}

export const ORDER_STATUS: Record<OrderStatus, Copy & { hint: string }> = {
  received: { label: 'Новая', tone: 'info', hint: 'Заявка пришла из учётной системы. Возьмите её в работу, чтобы начать подбор.' },
  matching: { label: 'Подбор товаров', tone: 'info', hint: 'Подберите товары поставщиков по позициям и отправьте предложение. Позиции без подбора можно дослать позже.' },
  offer_partial: { label: 'Предложение отправлено частично', tone: 'info', hint: 'Покупатель видит счёт на подобранные позиции. Обработайте оставшиеся — статус и счёт обновятся автоматически.' },
  offer_ready: { label: 'Предложение отправлено', tone: 'info', hint: 'Все позиции обработаны. После оплаты счёта передайте заказ в комплектацию.' },
  fulfillment: { label: 'Комплектация', tone: 'info', hint: 'Заказ оплачен и собирается. Когда товар уйдёт со склада, отметьте отгрузку.' },
  shipped: { label: 'Отгружена', tone: 'info', hint: 'Товар отгружен. Завершите заявку, когда покупатель его получит.' },
  completed: { label: 'Выполнена', tone: 'success', hint: 'Заявка закрыта, действий не требуется.' },
  cancelled: { label: 'Отменена', tone: 'neutral', hint: 'Заявка отменена, счета аннулированы.' },
};

export const PAYMENT_STATUS: Record<PaymentStatus, Copy> = {
  not_invoiced: { label: 'Счёт не выставлен', tone: 'neutral' },
  awaiting_payment: { label: 'Ждёт оплаты', tone: 'warning' },
  partially_paid: { label: 'Оплачена частично', tone: 'warning' },
  paid: { label: 'Оплачена', tone: 'success' },
};

export const ITEM_STATUS: Record<ItemStatus, Copy> = {
  pending: { label: 'Ждёт подбора', tone: 'warning' },
  matched: { label: 'Подобрано', tone: 'success' },
  unavailable: { label: 'Нет в наличии', tone: 'neutral' },
};

export const INVOICE_STATUS: Record<InvoiceStatus, Copy> = {
  issued: { label: 'Ждёт оплаты', tone: 'warning' },
  paid: { label: 'Оплачен', tone: 'success' },
  void: { label: 'Аннулирован', tone: 'neutral' },
};

export const ACTION: Record<OrderAction, { label: string; variant: 'primary' | 'danger' }> = {
  start_matching: { label: 'Взять в работу', variant: 'primary' },
  publish_offer: { label: 'Отправить предложение и выставить счёт', variant: 'primary' },
  start_fulfillment: { label: 'Передать в комплектацию', variant: 'primary' },
  ship: { label: 'Отметить отгрузку', variant: 'primary' },
  complete: { label: 'Завершить заявку', variant: 'primary' },
  cancel: { label: 'Отменить заявку', variant: 'danger' },
};

export const EVENT: Record<EventKind, { icon: IconName; tone: Tone }> = {
  status_changed: { icon: 'arrow-right', tone: 'info' },
  item_matched: { icon: 'check', tone: 'success' },
  item_unavailable: { icon: 'ban', tone: 'neutral' },
  item_reset: { icon: 'clock', tone: 'warning' },
  invoice_issued: { icon: 'file', tone: 'info' },
  invoice_voided: { icon: 'x', tone: 'neutral' },
  invoice_paid: { icon: 'wallet', tone: 'success' },
};
