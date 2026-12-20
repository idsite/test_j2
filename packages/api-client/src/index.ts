import createClient from 'openapi-fetch';
import type { components, paths } from './schema';

/*
 * Типы приходят из OpenAPI-схемы API (openapi.json → schema.d.ts, см. `pnpm openapi`).
 * Здесь — короткие имена для фронтендов и тонкая обёртка над openapi-fetch.
 */
type Schemas = components['schemas'];

export type Order = Schemas['OrderDto'];
export type OrderItem = Schemas['OrderItemDto'];
export type Invoice = Schemas['InvoiceDto'];
export type Totals = Schemas['TotalsDto'];
export type Payer = Schemas['PayerDto'];
export type StatusHistoryEntry = Schemas['StatusHistoryEntryDto'];

export type OrderStatus = Schemas['OrderStatus'];
export type PaymentStatus = Schemas['PaymentStatus'];
export type ItemStatus = Schemas['ItemStatus'];
export type InvoiceStatus = Schemas['InvoiceStatus'];

export type AdminOrder = Schemas['AdminOrderDto'];
export type AdminOrderListItem = Schemas['AdminOrderListItemDto'];
export type OrderEvent = Schemas['OrderEventDto'];
export type EventKind = Schemas['EventKind'];
export type OrderAction = Schemas['OrderAction'];
export type TransitionAction = Schemas['TransitionAction'];
export type ActionAvailability = Schemas['ActionAvailabilityDto'];
export type UpdateItemInput = Schemas['UpdateItemDto'];

export type Scenario = Schemas['ScenarioDto'];
export type ScenarioKey = Schemas['ScenarioKey'];
export type DemoState = Schemas['DemoStateDto'];

/** Ошибка API с HTTP-статусом и сообщением, которое можно показать человеку. */
export class ApiError extends Error {
  constructor(
    /** HTTP-статус; 0 — сервер недоступен. */
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  /** Действие запрещено в текущем состоянии заявки. */
  get isConflict(): boolean {
    return this.status === 409;
  }
}

/** NestJS отдаёт ошибку как { message: string | string[] }. */
function messageOf(error: unknown, status: number): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const { message } = error as { message: unknown };
    if (Array.isArray(message)) return message.join('; ');
    if (typeof message === 'string') return message;
  }
  return `Сервер ответил ошибкой ${status}.`;
}

interface FetchResult<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

async function unwrap<T>(request: Promise<FetchResult<T>>): Promise<T> {
  let result: FetchResult<T>;
  try {
    result = await request;
  } catch {
    throw new ApiError(0, 'Нет связи с сервером. Проверьте подключение и попробуйте ещё раз.');
  }
  if (!result.response.ok || result.data === undefined) {
    throw new ApiError(result.response.status, messageOf(result.error, result.response.status));
  }
  return result.data;
}

/** @param baseUrl адрес API без `/api`; пустая строка — тот же хост (через прокси Vite или nginx). */
export function createApiClient(baseUrl = '') {
  const client = createClient<paths>({ baseUrl });
  const byNumber = (number: string) => ({ params: { path: { number } } });

  return {
    /** Заявка глазами покупателя. */
    getOrder: (number: string): Promise<Order> => unwrap(client.GET('/api/orders/{number}', byNumber(number))),

    /** Ссылка на PDF счёта: сервер отдаёт файл с заголовком attachment, браузер его скачивает. */
    invoicePdfUrl: (number: string, invoiceId: number): string =>
      `${baseUrl}/api/orders/${encodeURIComponent(number)}/invoices/${invoiceId}/pdf`,

    admin: {
      listOrders: (): Promise<AdminOrderListItem[]> => unwrap(client.GET('/api/admin/orders')),

      getOrder: (number: string): Promise<AdminOrder> =>
        unwrap(client.GET('/api/admin/orders/{number}', byNumber(number))),

      transition: (number: string, action: TransitionAction, reason?: string): Promise<AdminOrder> =>
        unwrap(
          client.POST('/api/admin/orders/{number}/transitions', { ...byNumber(number), body: { action, reason } }),
        ),

      publishOffer: (number: string): Promise<AdminOrder> =>
        unwrap(client.POST('/api/admin/orders/{number}/offer', byNumber(number))),

      updateItem: (number: string, itemId: number, input: UpdateItemInput): Promise<AdminOrder> =>
        unwrap(
          client.PATCH('/api/admin/orders/{number}/items/{itemId}', {
            params: { path: { number, itemId } },
            body: input,
          }),
        ),

      payInvoice: (number: string, invoiceId: number): Promise<AdminOrder> =>
        unwrap(
          client.POST('/api/admin/orders/{number}/invoices/{invoiceId}/pay', {
            params: { path: { number, invoiceId } },
          }),
        ),
    },

    demo: {
      /** null — демо-режим на сервере выключен (эндпоинт отвечает 404). */
      async getState(): Promise<DemoState | null> {
        try {
          return await unwrap(client.GET('/api/demo/scenarios'));
        } catch (error) {
          if (error instanceof ApiError && error.isNotFound) return null;
          throw error;
        }
      },

      apply: (key: ScenarioKey): Promise<DemoState> =>
        unwrap(client.POST('/api/demo/scenarios/{key}/apply', { params: { path: { key } } })),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
