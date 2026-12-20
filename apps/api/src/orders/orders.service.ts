import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { invoiceNumberFor, seller } from '../config/seller.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AdminOrderDto, AdminOrderListItemDto, EventKind, UpdateItemDto } from './dto/admin.dto.js';
import type { OrderDto } from './dto/order.dto.js';
import { lineTotalKopecks } from './order-calc.js';
import {
  canEditItems,
  decideAction,
  isOfferPublished,
  offerStatusFor,
  type OrderAction,
  type OrderStatus,
} from './order-status.machine.js';
import {
  factsOf,
  ORDER_INCLUDE,
  paidItemIds,
  toAdminListItemDto,
  toAdminOrderDto,
  toOrderDto,
  type InvoiceRecord,
  type OrderRecord,
} from './order.mapper.js';

type Tx = Prisma.TransactionClient;

const STATUS_MESSAGES: Record<OrderStatus, string> = {
  received: 'Заявка получена из учётной системы.',
  matching: 'Заявка взята в работу.',
  offer_partial: 'Предложение отправлено покупателю частично: часть позиций ещё подбирается.',
  offer_ready: 'Все позиции обработаны, предложение готово.',
  fulfillment: 'Заказ передан в комплектацию.',
  shipped: 'Заказ отгружен.',
  completed: 'Заявка выполнена.',
  cancelled: 'Заявка отменена.',
};

const formatRub = (kopecks: number): string =>
  `${new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .format(kopecks / 100)
    .replace(/[\u00a0\u202f]/g, ' ')} руб.`;

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  // ───────────────────────── Чтение ─────────────────────────

  async getForCustomer(number: string): Promise<OrderDto> {
    return toOrderDto(await this.load(this.prisma, number));
  }

  async getForAdmin(number: string): Promise<AdminOrderDto> {
    return toAdminOrderDto(await this.load(this.prisma, number));
  }

  async listForAdmin(): Promise<AdminOrderListItemDto[]> {
    const orders = await this.prisma.order.findMany({ include: ORDER_INCLUDE, orderBy: { receivedAt: 'desc' } });
    return orders.map(toAdminListItemDto);
  }

  /** Счёт для PDF вместе с заявкой: в документе нужны плательщик и позиции, не вошедшие в счёт. */
  async getInvoiceWithOrder(number: string, invoiceId: number): Promise<{ order: OrderRecord; invoice: InvoiceRecord }> {
    const order = await this.load(this.prisma, number);
    const invoice = order.invoices.find((candidate) => candidate.id === invoiceId);
    if (!invoice) throw new NotFoundException(`Счёт не найден в заявке № ${number}.`);
    return { order, invoice };
  }

  // ───────────────────────── Действия сотрудника ─────────────────────────

  /** Переход по цепочке статусов. Разрешён ли он, решает машина статусов. */
  async runAction(number: string, action: OrderAction, reason?: string): Promise<AdminOrderDto> {
    const cancelReason = reason?.trim();
    if (action === 'cancel' && !cancelReason) {
      throw new BadRequestException('Укажите причину отмены: её увидит покупатель.');
    }

    return this.mutate(number, async (tx, order, now) => {
      const decision = decideAction(action, factsOf(order));
      if (!decision.allowed) throw new ConflictException(decision.reason);

      await tx.order.update({
        where: { id: order.id },
        data: { status: decision.to, cancelReason: action === 'cancel' ? cancelReason : order.cancelReason },
      });

      if (action === 'cancel') {
        // Неоплаченные счета отменённой заявки аннулируем, чтобы по ним не платили.
        for (const invoice of order.invoices.filter((candidate) => candidate.status === 'issued')) {
          await this.voidInvoice(tx, order.id, invoice, 'заявка отменена', now);
        }
      }

      const message =
        action === 'cancel' ? `${STATUS_MESSAGES.cancelled} Причина: ${cancelReason}` : STATUS_MESSAGES[decision.to];
      await this.log(tx, order.id, 'status_changed', message, now, decision.to);

      if (action === 'publish_offer') {
        await this.syncInvoice(tx, await this.load(tx, number), now);
      }
    });
  }

  /** Сохраняет подбор по позиции. После отправки предложения заодно обновляет статус и счёт. */
  async updateItem(number: string, itemId: number, dto: UpdateItemDto): Promise<AdminOrderDto> {
    return this.mutate(number, async (tx, order, now) => {
      if (!canEditItems(order.status)) {
        throw new ConflictException(
          order.status === 'received'
            ? 'Сначала возьмите заявку в работу.'
            : 'Подбор позиций закрыт: заявка уже в комплектации или завершена.',
        );
      }

      const item = order.items.find((candidate) => candidate.id === itemId);
      if (!item) throw new NotFoundException(`Позиция не найдена в заявке № ${number}.`);
      if (paidItemIds(order).has(item.id)) {
        throw new ConflictException('Позиция уже оплачена: изменить её нельзя.');
      }

      const data = this.itemDataFor(dto, item.quantity.toNumber());

      const published = isOfferPublished(order.status);
      if (published && data.status !== 'matched') {
        const matchedLeft = order.items.filter((other) => other.status === 'matched' && other.id !== item.id).length;
        if (matchedLeft === 0) {
          throw new ConflictException('В отправленном предложении должна остаться хотя бы одна подобранная позиция.');
        }
      }

      await tx.orderItem.update({ where: { id: item.id }, data });

      const kind: EventKind =
        data.status === 'matched' ? 'item_matched' : data.status === 'unavailable' ? 'item_unavailable' : 'item_reset';
      const messages: Record<typeof data.status, string> = {
        matched: `Позиция ${item.position}: подобран товар «${data.supplierName}», ${formatRub(data.unitPriceKopecks ?? 0)} за ${item.unit}`,
        unavailable: `Позиция ${item.position}: товар недоступен у поставщиков.`,
        pending: `Позиция ${item.position}: возвращена в подбор.`,
      };
      await this.log(tx, order.id, kind, messages[data.status], now);

      if (!published) return;

      // Предложение уже у покупателя: статус и счёт должны соответствовать новому подбору.
      const fresh = await this.load(tx, number);
      const nextStatus = offerStatusFor(factsOf(fresh).pendingCount);
      if (nextStatus !== fresh.status) {
        await tx.order.update({ where: { id: fresh.id }, data: { status: nextStatus } });
        await this.log(tx, fresh.id, 'status_changed', STATUS_MESSAGES[nextStatus], now, nextStatus);
      }
      await this.syncInvoice(tx, fresh, now);
    });
  }

  async payInvoice(number: string, invoiceId: number): Promise<AdminOrderDto> {
    return this.mutate(number, async (tx, order, now) => {
      const invoice = order.invoices.find((candidate) => candidate.id === invoiceId);
      if (!invoice) throw new NotFoundException(`Счёт не найден в заявке № ${number}.`);
      if (invoice.status !== 'issued') {
        throw new ConflictException(
          invoice.status === 'paid' ? 'Счёт уже оплачен.' : 'Счёт аннулирован: оплатить его нельзя.',
        );
      }

      await tx.invoice.update({ where: { id: invoice.id }, data: { status: 'paid', paidAt: now } });
      await this.log(tx, order.id, 'invoice_paid', `Счёт ${invoice.number} оплачен: ${formatRub(invoice.totalKopecks)}`, now);
    });
  }

  // ───────────────────────── Внутреннее ─────────────────────────

  private async load(client: Tx, number: string): Promise<OrderRecord> {
    const order = await client.order.findUnique({ where: { number }, include: ORDER_INCLUDE });
    if (!order) throw new NotFoundException(`Заявка № ${number} не найдена.`);
    return order;
  }

  /** Общая обвязка изменений: транзакция, отметка времени, сброс ключа демо-сценария. */
  private async mutate(
    number: string,
    change: (tx: Tx, order: OrderRecord, now: Date) => Promise<void>,
  ): Promise<AdminOrderDto> {
    return this.prisma.$transaction(async (tx) => {
      const order = await this.load(tx, number);
      const now = new Date();
      await change(tx, order, now);
      await tx.order.update({ where: { id: order.id }, data: { demoScenarioKey: null, updatedAt: now } });
      return toAdminOrderDto(await this.load(tx, number));
    });
  }

  private itemDataFor(dto: UpdateItemDto, quantity: number) {
    if (dto.status !== 'matched') {
      return {
        status: dto.status,
        supplierName: null,
        supplierSku: null,
        unitPriceKopecks: null,
        lineTotalKopecks: null,
        shippingEta: null,
        note: dto.status === 'unavailable' ? dto.note?.trim() || null : null,
      };
    }

    const supplierName = dto.supplierName?.trim();
    if (!supplierName) throw new BadRequestException('Укажите товар поставщика.');
    if (dto.unitPriceKopecks === undefined) throw new BadRequestException('Укажите цену за единицу.');

    return {
      status: dto.status,
      supplierName,
      supplierSku: dto.supplierSku?.trim() || null,
      unitPriceKopecks: dto.unitPriceKopecks,
      lineTotalKopecks: lineTotalKopecks(quantity, dto.unitPriceKopecks),
      shippingEta: dto.shippingEta?.trim() || null,
      note: null,
    };
  }

  /**
   * Правило счёта: неоплаченный счёт всегда покрывает все подобранные позиции,
   * которые ещё не вошли в оплаченный счёт. Если состав изменился — старый счёт
   * аннулируется и выставляется новый; оплаченные счета не трогаем.
   */
  private async syncInvoice(tx: Tx, order: OrderRecord, now: Date): Promise<void> {
    const alreadyPaid = paidItemIds(order);
    const billable = order.items.filter((item) => item.status === 'matched' && !alreadyPaid.has(item.id));
    const current = order.invoices.find((invoice) => invoice.status === 'issued');

    if (current && this.sameComposition(current, billable)) return;

    if (current) {
      await this.voidInvoice(tx, order.id, current, 'состав предложения изменился', now);
    }
    if (billable.length === 0) return;

    const number = invoiceNumberFor(order.number, order.invoices.length);
    const totalKopecks = billable.reduce((acc, item) => acc + (item.lineTotalKopecks ?? 0), 0);

    await tx.invoice.create({
      data: {
        orderId: order.id,
        number,
        totalKopecks,
        issuedAt: now,
        replacesNumber: current?.number ?? null,
        isTraining: seller.invoicesAreTraining,
        note: seller.invoiceNote,
        lines: {
          create: billable.map((item) => ({
            orderItemId: item.id,
            position: item.position,
            name: item.supplierName ?? item.clientName,
            sku: item.supplierSku,
            quantity: item.quantity,
            unit: item.unit,
            unitPriceKopecks: item.unitPriceKopecks ?? 0,
            lineTotalKopecks: item.lineTotalKopecks ?? 0,
          })),
        },
      },
    });
    await this.log(tx, order.id, 'invoice_issued', `Выставлен счёт ${number} на ${formatRub(totalKopecks)}`, now);
  }

  private sameComposition(invoice: InvoiceRecord, items: OrderRecord['items']): boolean {
    if (invoice.lines.length !== items.length) return false;
    return items.every((item) => {
      const line = invoice.lines.find((candidate) => candidate.orderItemId === item.id);
      return (
        line !== undefined &&
        line.name === (item.supplierName ?? item.clientName) &&
        line.sku === item.supplierSku &&
        line.quantity.equals(item.quantity) &&
        line.unit === item.unit &&
        line.unitPriceKopecks === item.unitPriceKopecks &&
        line.lineTotalKopecks === item.lineTotalKopecks
      );
    });
  }

  private async voidInvoice(tx: Tx, orderId: number, invoice: InvoiceRecord, why: string, now: Date): Promise<void> {
    await tx.invoice.update({ where: { id: invoice.id }, data: { status: 'void', voidedAt: now } });
    await this.log(tx, orderId, 'invoice_voided', `Счёт ${invoice.number} аннулирован: ${why}.`, now);
  }

  private async log(
    tx: Tx,
    orderId: number,
    kind: EventKind,
    message: string,
    at: Date,
    status: OrderStatus | null = null,
  ): Promise<void> {
    await tx.orderEvent.create({ data: { orderId, kind, status, message, createdAt: at } });
  }
}
