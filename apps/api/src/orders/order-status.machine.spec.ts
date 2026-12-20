import { describe, expect, it } from 'vitest';
import {
  availableActions,
  canEditItems,
  decideAction,
  offerStatusFor,
  ORDER_ACTIONS,
  ORDER_STATUSES,
  type OrderAction,
  type OrderFacts,
  type OrderStatus,
} from './order-status.machine.js';

const facts = (overrides: Partial<OrderFacts> = {}): OrderFacts => ({
  status: 'matching',
  matchedCount: 9,
  pendingCount: 1,
  paymentStatus: 'not_invoiced',
  ...overrides,
});

const target = (action: OrderAction, overrides: Partial<OrderFacts>): OrderStatus | null => {
  const decision = decideAction(action, facts(overrides));
  return decision.allowed ? decision.to : null;
};

describe('цепочка статусов', () => {
  it('проходит от получения заявки до выполнения', () => {
    expect(target('start_matching', { status: 'received' })).toBe('matching');
    expect(target('publish_offer', { status: 'matching', pendingCount: 0 })).toBe('offer_ready');
    expect(target('start_fulfillment', { status: 'offer_ready', pendingCount: 0, paymentStatus: 'paid' })).toBe(
      'fulfillment',
    );
    expect(target('ship', { status: 'fulfillment' })).toBe('shipped');
    expect(target('complete', { status: 'shipped' })).toBe('completed');
  });

  it('не допускает переходов, которых нет в таблице', () => {
    // Для каждой пары «статус — действие» разрешён ровно тот переход, что описан в README.
    const allowed: Partial<Record<OrderStatus, OrderAction[]>> = {
      received: ['start_matching', 'cancel'],
      matching: ['publish_offer', 'cancel'],
      offer_partial: ['cancel'],
      offer_ready: ['start_fulfillment', 'cancel'],
      fulfillment: ['ship'],
      shipped: ['complete'],
    };

    for (const status of ORDER_STATUSES) {
      for (const action of ORDER_ACTIONS) {
        // Условия выполнены: есть подобранные позиции, оплата получена там, где она нужна.
        const paymentStatus = action === 'cancel' ? 'awaiting_payment' : 'paid';
        const decision = decideAction(action, facts({ status, paymentStatus, pendingCount: status === 'offer_partial' ? 1 : 0 }));
        expect(decision.allowed, `${status} → ${action}`).toBe(allowed[status]?.includes(action) ?? false);
      }
    }
  });

  it('из конечных статусов выхода нет', () => {
    for (const status of ['completed', 'cancelled'] as const) {
      for (const action of ORDER_ACTIONS) {
        expect(decideAction(action, facts({ status })).allowed).toBe(false);
      }
      expect(availableActions(facts({ status }))).toEqual([]);
    }
  });
});

describe('отправка предложения', () => {
  it('частичное, пока есть позиции в подборе, и полное, когда их нет', () => {
    expect(target('publish_offer', { pendingCount: 1 })).toBe('offer_partial');
    expect(target('publish_offer', { pendingCount: 0 })).toBe('offer_ready');
    expect(offerStatusFor(3)).toBe('offer_partial');
    expect(offerStatusFor(0)).toBe('offer_ready');
  });

  it('невозможна без единой подобранной позиции', () => {
    const decision = decideAction('publish_offer', facts({ matchedCount: 0, pendingCount: 10 }));
    expect(decision).toEqual({ allowed: false, reason: 'Нужна хотя бы одна подобранная позиция.' });
  });
});

describe('оплата и обработка — разные оси', () => {
  it('комплектация требует полной оплаты', () => {
    for (const paymentStatus of ['not_invoiced', 'awaiting_payment', 'partially_paid'] as const) {
      expect(target('start_fulfillment', { status: 'offer_ready', pendingCount: 0, paymentStatus })).toBeNull();
    }
    expect(target('start_fulfillment', { status: 'offer_ready', pendingCount: 0, paymentStatus: 'paid' })).toBe(
      'fulfillment',
    );
  });

  it('оплата частичного предложения не переводит заявку в комплектацию', () => {
    const decision = decideAction('start_fulfillment', facts({ status: 'offer_partial', paymentStatus: 'paid' }));
    expect(decision).toEqual({ allowed: false, reason: 'Сначала обработайте все позиции заявки.' });
  });

  it('оплаченную заявку нельзя отменить', () => {
    expect(target('cancel', { status: 'offer_ready', paymentStatus: 'awaiting_payment' })).toBe('cancelled');
    expect(target('cancel', { status: 'offer_ready', paymentStatus: 'paid' })).toBeNull();
    expect(target('cancel', { status: 'offer_partial', paymentStatus: 'partially_paid' })).toBeNull();
  });
});

describe('действия для админки', () => {
  it('показывает недоступное действие вместе с причиной', () => {
    const actions = availableActions(facts({ status: 'offer_ready', pendingCount: 0, paymentStatus: 'awaiting_payment' }));
    expect(actions).toEqual([
      { action: 'start_fulfillment', allowed: false, reason: 'Нужна полная оплата счёта.' },
      { action: 'cancel', allowed: true, reason: null },
    ]);
  });

  it('подбор позиций открыт только до комплектации', () => {
    expect(ORDER_STATUSES.filter(canEditItems)).toEqual(['matching', 'offer_partial', 'offer_ready']);
  });
});
