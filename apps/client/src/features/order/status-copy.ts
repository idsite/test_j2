import type { ItemStatus, OrderStatus, PaymentStatus } from '@cabinet/api-client';
import type { Tone } from '@cabinet/ui';

/*
 * Названия статусов для покупателя. Коды приходят с сервера, формулировки — здесь:
 * у сотрудника в админке они свои.
 */

interface StatusCopy {
  label: string;
  tone: Tone;
}

/** Обработка заявки: что сейчас делает компания. */
export const ORDER_STATUS: Record<OrderStatus, StatusCopy> = {
  received: { label: 'Заявка принята', tone: 'info' },
  matching: { label: 'Подбираем товары', tone: 'info' },
  offer_partial: { label: 'Предложение готово частично', tone: 'info' },
  offer_ready: { label: 'Предложение готово', tone: 'info' },
  fulfillment: { label: 'Готовим к отгрузке', tone: 'info' },
  shipped: { label: 'Заказ отгружен', tone: 'info' },
  completed: { label: 'Заявка выполнена', tone: 'success' },
  cancelled: { label: 'Заявка отменена', tone: 'neutral' },
};

/** Оплата — отдельная ось: о деньгах, а не о работе над заявкой. */
export const PAYMENT_STATUS: Record<PaymentStatus, StatusCopy> = {
  not_invoiced: { label: 'Счёт ещё не выставлен', tone: 'neutral' },
  awaiting_payment: { label: 'Ожидает оплаты', tone: 'warning' },
  partially_paid: { label: 'Оплачено частично', tone: 'warning' },
  paid: { label: 'Оплачено', tone: 'success' },
};

/**
 * Позиция без предложения — рабочее состояние, а не ошибка:
 * «в работе» показываем синим, «не можем предложить» — нейтральным, без красного.
 */
export const ITEM_STATUS: Record<ItemStatus, StatusCopy> = {
  pending: { label: 'Подбираем', tone: 'info' },
  matched: { label: 'Подобрано', tone: 'success' },
  unavailable: { label: 'Не можем предложить', tone: 'neutral' },
};

/** Этапы степпера. Несколько статусов могут относиться к одному этапу. */
export const STAGES = [
  { key: 'received', title: 'Заявка принята', statuses: ['received'] },
  { key: 'matching', title: 'Подбор товаров', statuses: ['matching'] },
  { key: 'offer', title: 'Предложение и счёт', statuses: ['offer_partial', 'offer_ready'] },
  { key: 'delivery', title: 'Комплектация и отгрузка', statuses: ['fulfillment', 'shipped'] },
  { key: 'done', title: 'Заявка выполнена', statuses: ['completed'] },
] as const satisfies readonly { key: string; title: string; statuses: readonly OrderStatus[] }[];

export type StageKey = (typeof STAGES)[number]['key'];

/** Формы слова «позиция»: именительный (9 позиций), винительный (подбираем 1 позицию), родительный (из 10 позиций). */
export const POSITIONS = ['позиция', 'позиции', 'позиций'] as const;
export const POSITIONS_ACC = ['позицию', 'позиции', 'позиций'] as const;
export const POSITIONS_GEN = ['позиции', 'позиций', 'позиций'] as const;
