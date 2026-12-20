import type { Invoice, Order, OrderItem, OrderStatus } from '@cabinet/api-client';
import { countOf, formatDate, formatMoney, type StepperStep, type StepState, type Tone } from '@cabinet/ui';
import {
  ORDER_STATUS,
  PAYMENT_STATUS,
  POSITIONS,
  POSITIONS_ACC,
  POSITIONS_GEN,
  STAGES,
  type StageKey,
} from './status-copy';

/**
 * Модель представления заявки: всё, что покупатель читает на странице, выводится здесь
 * из данных API одной чистой функцией. Компоненты только рисуют результат.
 */

export interface OrderViewOptions {
  /** Часовой пояс для дат; по умолчанию — пояс пользователя. Нужен тестам. */
  timeZone?: string;
}

export interface StatusBadge {
  label: string;
  tone: Tone;
}

/** Нужно ли что-то сделать покупателю. */
export interface ActionView {
  /** required — без этого заявка не двинется; optional — можно сделать сейчас, можно позже; none — ждать. */
  kind: 'required' | 'optional' | 'none';
  title: string;
  text: string;
}

/** Счёт в блоке состояния заявки: его показываем под текстом о том, что делать. */
export interface InvoiceView {
  invoice: Invoice;
  status: StatusBadge;
  /**
   * Показывать ли статус на самом счёте. «Оплачен» — всегда: по блоку должно быть видно, что платить не нужно.
   * «Ожидает оплаты» — только рядом с другим счётом: у единственного это уже сказано в шапке и в тексте действия.
   */
  showStatus: boolean;
  /** «9 позиций: 1–9». */
  coverage: string;
  /** Пояснения: что не вошло в счёт и какой счёт он заменил. */
  notes: string[];
}

export interface TotalsView {
  label: string;
  /** «9 из 10 позиций». */
  scope: string | null;
  /** null — оценённых позиций ещё нет: показываем текст, а не «0 ₽». */
  amountKopecks: number | null;
  /** Сумма ещё может измениться. */
  preliminary: boolean;
  note: string | null;
}

/** Как показать позицию, по которой предложения ещё нет. */
export interface PendingItemCopy {
  label: string;
  /** Работа идёт — спокойный синий; заявка отменена — нейтральный серый. */
  tone: Tone;
  text: string;
  /** Текст на месте цены и суммы — словами, чтобы пустое место не читалось как «бесплатно». */
  price: string;
}

export interface ItemsView {
  /** Сводка под заголовком списка: «Подобрано 9 из 10, остальные в работе». */
  subtitle: string;
  pending: PendingItemCopy;
}

export interface OrderView {
  process: StatusBadge;
  payment: StatusBadge;
  /** Что сейчас происходит с заявкой. */
  now: { title: string; text: string };
  action: ActionView;
  steps: StepperStep[];
  /** Все действующие счета: неоплаченный и уже оплаченные. Пусто — счёт ещё не выставлен или аннулирован. */
  invoices: InvoiceView[];
  /** Сколько оплачено и сколько осталось — когда счетов несколько. */
  paymentSummary: { paidKopecks: number; dueKopecks: number } | null;
  /** Оговорка к счетам: в прототипе — что счёт учебный. */
  invoiceDisclaimer: string | null;
  items: ItemsView;
  totals: TotalsView;
}

const NOTHING_REQUIRED = 'От вас ничего не требуется';

/** [1,2,3,5,7,8] → «1–3, 5, 7–8». */
export function formatPositions(positions: readonly number[]): string {
  const sorted = [...positions].sort((a, b) => a - b);
  const ranges: string[] = [];

  for (let i = 0; i < sorted.length; i += 1) {
    const start = sorted[i]!;
    let end = start;
    while (sorted[i + 1] === end + 1) {
      end += 1;
      i += 1;
    }
    ranges.push(start === end ? `${start}` : `${start}–${end}`);
  }
  return ranges.join(', ');
}

const stageIndexOf = (status: OrderStatus): number =>
  STAGES.findIndex((stage) => (stage.statuses as readonly OrderStatus[]).includes(status));

// ───────────────────────── Этапы ─────────────────────────

function buildSteps(order: Order, day: (iso: string) => string): StepperStep[] {
  const { totals, history } = order;
  const cancelled = order.status === 'cancelled';

  // Отменённая заявка остановилась на последнем этапе, до которого дошла.
  const lastWorkingStatus = cancelled
    ? ([...history].reverse().find((entry) => entry.status !== 'cancelled')?.status ?? 'received')
    : order.status;
  const currentIndex = stageIndexOf(lastWorkingStatus);

  const reachedAt = (statuses: readonly OrderStatus[]): string | null =>
    history.find((entry) => statuses.includes(entry.status))?.at ?? null;
  const cancelledAt = [...history].reverse().find((entry) => entry.status === 'cancelled')?.at ?? null;
  const progress = `${totals.pricedCount} из ${totals.totalCount}`;

  const captionForCurrent = (key: StageKey): string | null => {
    switch (key) {
      case 'received':
        return 'Скоро возьмём в работу';
      case 'matching':
        return totals.pricedCount > 0 ? `Подобрано ${progress}` : 'Менеджер начал подбор';
      case 'offer':
        if (order.status === 'offer_partial') return `Частично: ${progress}`;
        if (order.paymentStatus === 'paid') return 'Оплачено';
        return order.paymentStatus === 'partially_paid' ? 'Ждёт доплаты' : 'Ждёт оплаты';
      case 'delivery': {
        const shippedAt = reachedAt(['shipped']);
        return order.status === 'shipped' && shippedAt ? `Отгружен ${day(shippedAt)}` : 'Комплектуем заказ';
      }
      case 'done':
        return null;
    }
  };

  // Что нужно, чтобы дойти до будущего этапа, — ответ на вопрос «что дальше».
  const captionForUpcoming = (key: StageKey): string | null => {
    if (cancelled) return null;
    if (key === 'offer') return 'После подбора';
    if (key === 'delivery') {
      if (order.paymentStatus === 'paid') return 'Следующий шаг';
      return order.paymentStatus === 'partially_paid' ? 'После полной оплаты' : 'После оплаты';
    }
    return null;
  };

  return STAGES.map((stage, index) => {
    let state: StepState;
    if (order.status === 'completed' || index < currentIndex) state = 'done';
    else if (index === currentIndex) state = cancelled ? 'stopped' : 'current';
    else state = 'upcoming';

    // Предложение уже отправлено, но подбор части позиций продолжается (у отменённой заявки работа остановлена).
    if (stage.key === 'matching' && state === 'done' && totals.pendingCount > 0 && !cancelled) state = 'partial';

    let caption: string | null;
    if (state === 'done') {
      const at = stage.key === 'received' ? order.receivedAt : reachedAt(stage.statuses);
      caption = at ? day(at) : null;
    } else if (state === 'partial') {
      caption = `${progress}, подбор продолжается`;
    } else if (state === 'stopped') {
      caption = cancelledAt ? `Отменена ${day(cancelledAt)}` : 'Отменена';
    } else if (state === 'current') {
      caption = captionForCurrent(stage.key);
    } else {
      caption = captionForUpcoming(stage.key);
    }

    return { key: stage.key, title: stage.title, state, caption };
  });
}

// ───────────────────────── Что происходит и что делать ─────────────────────────

function describe(order: Order): Pick<OrderView, 'now' | 'action'> {
  const { totals, paymentStatus } = order;
  const { totalCount: total, pricedCount: priced, pendingCount: pending, unavailableCount: unavailable } = totals;

  const progress = `${priced} из ${countOf(total, POSITIONS_GEN)}`;
  const unpaid = order.invoices.find((invoice) => invoice.status === 'issued') ?? null;
  const due = unpaid ? formatMoney(unpaid.totalKopecks) : '';

  const nothing = (text: string, title = NOTHING_REQUIRED): ActionView => ({ kind: 'none', title, text });

  switch (order.status) {
    case 'received':
      return {
        now: {
          title: 'Мы получили вашу заявку',
          text: `В заявке ${countOf(total, POSITIONS)}. Менеджер возьмёт её в работу и начнёт подбирать товары у поставщиков.`,
        },
        action: nothing('Предложения и цены будут появляться в списке позиций. Счёт выставим, когда предложение будет готово.'),
      };

    case 'matching': {
      let text: string;
      if (priced === 0) {
        text = 'Менеджер ищет подходящие товары у поставщиков. Предложения и цены будут появляться в списке позиций.';
      } else if (pending > 0) {
        text = `Уже подобрано ${progress}. Остальные в работе: предложения появляются в списке по мере подбора.`;
      } else {
        text = `Все позиции обработаны: подобрано ${progress}. Готовим предложение и счёт.`;
      }
      return {
        now: { title: 'Подбираем товары по вашему списку', text },
        action: nothing('Когда предложение будет готово, здесь появится счёт на оплату.'),
      };
    }

    case 'offer_partial': {
      const now = {
        title: 'Предложение готово частично',
        text: `Подобрано ${progress}. Ещё ${countOf(pending, POSITIONS_ACC)} подбираем — как только закончим, обновим предложение.`,
      };

      if (unpaid && paymentStatus === 'awaiting_payment') {
        return {
          now,
          action: {
            kind: 'optional',
            title: 'Счёт можно оплатить уже сейчас',
            text: `В счёте ${unpaid.number} на ${due} — только подобранные позиции. Можно оплатить его сейчас: на оставшиеся выставим отдельный счёт. Или дождаться полного подбора — тогда счёт обновится.`,
          },
        };
      }
      if (unpaid) {
        return {
          now,
          action: {
            kind: 'optional',
            title: 'Можно внести доплату',
            text: `Счёт ${unpaid.number} на ${due} выставлен на позиции, добавленные после оплаты. Оплатить его можно сейчас или после полного подбора.`,
          },
        };
      }
      return {
        now,
        action: nothing(
          paymentStatus === 'partially_paid'
            ? 'Подобранные позиции оплачены. Когда подберём оставшиеся, выставим на них отдельный счёт.'
            : 'Счёт появится здесь, как только он будет выставлен.',
        ),
      };
    }

    case 'offer_ready': {
      const now = {
        title: 'Предложение готово',
        text:
          unavailable > 0
            ? `Мы обработали все позиции: подобрано ${progress}, ${countOf(unavailable, POSITIONS_ACC)} предложить не можем. Итог окончательный.`
            : 'Мы подобрали товары по всем позициям заявки. Итог окончательный.',
      };

      if (unpaid && paymentStatus === 'partially_paid') {
        return {
          now,
          action: {
            kind: 'required',
            title: 'Требуется доплата',
            text: `Оплатите счёт ${unpaid.number} на ${due}: он выставлен на позиции, добавленные после первой оплаты. Ранее оплачено ${formatMoney(totals.paidTotalKopecks)}.`,
          },
        };
      }
      if (unpaid) {
        return {
          now,
          action: {
            kind: 'required',
            title: 'Требуется оплата',
            text: `Оплатите счёт ${unpaid.number} на ${due}. После оплаты передадим заказ в комплектацию.`,
          },
        };
      }
      return {
        now,
        action: nothing('Оплата получена. Передаём заказ в комплектацию — сроки отгрузки указаны в каждой позиции.'),
      };
    }

    case 'fulfillment':
      return {
        now: {
          title: 'Готовим заказ к отгрузке',
          text: 'Оплата получена, комплектуем товары. Сроки отгрузки указаны в каждой позиции.',
        },
        action: nothing('Сообщим, когда заказ будет отгружен.'),
      };

    case 'shipped':
      return {
        now: { title: 'Заказ отгружен', text: 'Мы отгрузили товары по вашей заявке.' },
        action: nothing('Проверьте товар при получении. После этого мы закроем заявку.', 'Осталось получить товар'),
      };

    case 'completed':
      return {
        now: { title: 'Заявка выполнена', text: 'Товары отгружены и получены. Спасибо за заказ!' },
        action: nothing('Счёт остаётся доступным для скачивания.', 'Заявка закрыта'),
      };

    case 'cancelled':
      return {
        now: {
          title: 'Заявка отменена',
          text: order.cancelReason ? `Причина: ${order.cancelReason}` : 'Работа по заявке остановлена.',
        },
        action: nothing(
          'Счета по заявке аннулированы. Если заявку отменили по ошибке, свяжитесь с менеджером.',
          'Оплата не требуется',
        ),
      };
  }
}

// ───────────────────────── Счета ─────────────────────────

function buildInvoice(invoice: Invoice, order: Order, date: (iso: string) => string): InvoiceView {
  const included = new Set(invoice.itemPositions);
  const outside = order.items.filter((item) => !included.has(item.position));
  const notes: string[] = [];

  const list = (items: OrderItem[]): string => formatPositions(items.map((item) => item.position));
  const group = (filter: (item: OrderItem) => boolean, one: string, many: string): void => {
    const items = outside.filter(filter);
    if (items.length === 1) notes.push(`Позиция ${list(items)} ${one}`);
    if (items.length > 1) notes.push(`Позиции ${list(items)} ${many}`);
  };

  group(
    (item) => item.status === 'pending',
    'ещё подбирается и в счёт не входит.',
    'ещё подбираются и в счёт не входят.',
  );
  group(
    (item) => item.status === 'unavailable',
    'в счёт не входит: предложить её не можем.',
    'в счёт не входят: предложить их не можем.',
  );
  group((item) => item.status === 'matched', 'входит в другой счёт.', 'входят в другой счёт.');

  if (invoice.replacesNumber) {
    notes.push(`Заменяет счёт ${invoice.replacesNumber}: состав предложения изменился.`);
  }

  const paid = invoice.status === 'paid';
  return {
    invoice,
    status: {
      label: paid && invoice.paidAt ? `Оплачен ${date(invoice.paidAt)}` : paid ? 'Оплачен' : 'Ожидает оплаты',
      tone: paid ? 'success' : 'warning',
    },
    showStatus: paid || order.invoices.length > 1,
    coverage: `${countOf(invoice.itemPositions.length, POSITIONS)}: ${formatPositions(invoice.itemPositions)}`,
    notes,
  };
}

// ───────────────────────── Позиции ─────────────────────────

/** Позиция без предложения значит разное до начала подбора, во время него и после отмены заявки. */
function buildItems(order: Order): ItemsView {
  const { totalCount: total, pricedCount: priced, pendingCount: pending, unavailableCount: unavailable } = order.totals;
  const progress = `Подобрано ${priced} из ${total}`;

  if (order.status === 'cancelled') {
    return {
      subtitle: pending > 0 ? (priced > 0 ? `${progress}, подбор остановлен` : 'Подбор не проводился') : progress,
      pending: {
        label: 'Не подобрано',
        tone: 'neutral',
        text: 'Заявка отменена раньше, чем мы подобрали товар по этой позиции.',
        price: 'Цена не назначена',
      },
    };
  }

  if (order.status === 'received') {
    return {
      subtitle: 'Подбор ещё не начат',
      pending: {
        label: 'Ожидает подбора',
        tone: 'info',
        text: 'Подбор начнётся, когда менеджер возьмёт заявку в работу. Название, цена и срок отгрузки появятся здесь.',
        price: 'Цена появится после подбора',
      },
    };
  }

  let subtitle: string;
  if (pending === total) subtitle = 'Подбор начат, предложений пока нет';
  else if (pending > 0) subtitle = `${progress}, остальные в работе`;
  else if (unavailable > 0) subtitle = `${progress}, остальные предложить не можем`;
  else subtitle = `Подобраны все позиции: ${total}`;

  return {
    subtitle,
    pending: {
      label: 'Подбираем',
      tone: 'info',
      text: 'Менеджер подбирает товар у поставщиков. Название, цена и срок отгрузки появятся здесь.',
      price: 'Цена появится после подбора',
    },
  };
}

// ───────────────────────── Итог ─────────────────────────

function buildTotals(order: Order): TotalsView {
  const { totals, status } = order;
  const { totalCount: total, pricedCount: priced, pendingCount: pending, unavailableCount: unavailable } = totals;
  const scope = `${priced} из ${countOf(total, POSITIONS_GEN)}`;

  // Ни одной оценённой позиции: суммы нет вовсе — это не «ноль рублей».
  if (priced === 0) {
    return {
      label: 'Итог',
      scope: null,
      amountKopecks: null,
      preliminary: true,
      note:
        status === 'cancelled'
          ? 'Заявка отменена до подбора товаров.'
          : 'Сумма появится, когда мы подберём товары и назначим цены.',
    };
  }

  const base = { amountKopecks: totals.pricedTotalKopecks, scope };

  if (status === 'cancelled') {
    return {
      ...base,
      label: 'Сумма по подобранным позициям',
      preliminary: false,
      note: 'Заявка отменена — оплата не требуется.',
    };
  }

  if (!totals.isFinal) {
    let note: string;
    if (pending === 0) {
      note = 'Все позиции подобраны. Сумма станет окончательной, когда мы отправим предложение и счёт.';
    } else if (status === 'matching') {
      note = `Сумма предварительная: ещё ${countOf(pending, POSITIONS_ACC)} подбираем, и в итог они пока не входят. По мере подбора сумма вырастет; счёт выставим вместе с предложением.`;
    } else {
      note =
        pending === 1
          ? 'Сумма предварительная: 1 позиция ещё подбирается и в итог не входит. Когда подберём, итог увеличится на её стоимость, а счёт мы обновим.'
          : `Сумма предварительная: ${countOf(pending, POSITIONS)} ещё подбираются и в итог не входят. Когда подберём, итог увеличится на их стоимость, а счёт мы обновим.`;
    }
    return { ...base, label: 'Итого по подобранным позициям', preliminary: true, note };
  }

  return {
    ...base,
    label: 'Итого',
    scope: unavailable > 0 ? scope : countOf(total, POSITIONS),
    preliminary: false,
    note:
      unavailable > 0
        ? `${countOf(unavailable, POSITIONS_ACC)} предложить не можем — в итог ${unavailable === 1 ? 'она' : 'они'} не ${unavailable === 1 ? 'входит' : 'входят'}.`
        : null,
  };
}

// ───────────────────────── Сборка ─────────────────────────

export function buildOrderView(order: Order, options: OrderViewOptions = {}): OrderView {
  const day = (iso: string): string => formatDate(iso, 'day', options.timeZone);
  const cancelled = order.status === 'cancelled';
  // Счёт, который ждёт оплаты, — первым: о нём говорит текст действия. Оплаченные — следом, по порядку выставления.
  const invoices = [...order.invoices]
    .sort((a, b) => Number(a.status === 'paid') - Number(b.status === 'paid'))
    .map((invoice) => buildInvoice(invoice, order, day));

  return {
    process: ORDER_STATUS[order.status],
    // У отменённой заявки нет счетов, но «счёт ещё не выставлен» звучало бы как обещание.
    payment: cancelled ? { label: 'Оплата не требуется', tone: 'neutral' } : PAYMENT_STATUS[order.paymentStatus],
    ...describe(order),
    steps: buildSteps(order, day),
    invoices,
    paymentSummary:
      invoices.length > 1
        ? { paidKopecks: order.totals.paidTotalKopecks, dueKopecks: order.totals.dueTotalKopecks }
        : null,
    invoiceDisclaimer: order.invoices.find((invoice) => invoice.isTraining)?.note ?? null,
    items: buildItems(order),
    totals: buildTotals(order),
  };
}
