import { seller } from '../config/seller.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { Materials } from './materials.js';
import { buildScenario, type ScenarioKey } from './scenarios.js';

/**
 * Приводит учебную заявку к состоянию сценария: пересоздаёт позиции, счета и журнал.
 * Заявку и плательщика создаёт, если их ещё нет, — поэтому этой же функцией наполняется пустая БД.
 */
export async function applyScenario(
  prisma: PrismaClient,
  materials: Materials,
  key: ScenarioKey,
  now: Date = new Date(),
): Promise<void> {
  const scenario = buildScenario(key, materials, now);
  const { payer } = materials;

  await prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({ where: { number: materials.number } });

    const customerData = {
      name: payer.name,
      inn: payer.inn,
      kpp: payer.kpp,
      address: payer.address,
      email: payer.email,
      isFictional: payer.isFictional,
      note: payer.note,
    };
    const customer = existing
      ? await tx.customer.update({ where: { id: existing.customerId }, data: customerData })
      : await tx.customer.create({ data: customerData });

    const orderData = {
      status: scenario.status,
      currency: materials.currency,
      receivedAt: scenario.receivedAt,
      cancelReason: scenario.cancelReason,
      demoScenarioKey: key,
      updatedAt: now,
    };
    const order = existing
      ? await tx.order.update({ where: { id: existing.id }, data: orderData })
      : await tx.order.create({ data: { ...orderData, number: materials.number, customerId: customer.id } });

    // Счета удаляем раньше позиций: строки счёта ссылаются на позиции.
    await tx.invoice.deleteMany({ where: { orderId: order.id } });
    await tx.orderEvent.deleteMany({ where: { orderId: order.id } });
    await tx.orderItem.deleteMany({ where: { orderId: order.id } });

    const items = await tx.orderItem.createManyAndReturn({
      data: scenario.items.map((item) => ({ ...item, orderId: order.id })),
    });
    const itemByPosition = new Map(items.map((item) => [item.position, item]));

    for (const invoice of scenario.invoices) {
      await tx.invoice.create({
        data: {
          orderId: order.id,
          number: invoice.number,
          status: invoice.status,
          totalKopecks: invoice.totalKopecks,
          issuedAt: invoice.issuedAt,
          paidAt: invoice.paidAt,
          voidedAt: invoice.voidedAt,
          replacesNumber: invoice.replacesNumber,
          isTraining: materials.invoice.isTraining,
          note: materials.invoice.note ?? seller.invoiceNote,
          lines: {
            create: invoice.positions.map((position) => {
              const item = itemByPosition.get(position);
              if (!item || item.unitPriceKopecks === null || item.lineTotalKopecks === null) {
                throw new Error(`Сценарий «${key}»: позиция ${position} попала в счёт без цены`);
              }
              return {
                orderItemId: item.id,
                position,
                name: item.supplierName ?? item.clientName,
                sku: item.supplierSku,
                quantity: item.quantity,
                unit: item.unit,
                unitPriceKopecks: item.unitPriceKopecks,
                lineTotalKopecks: item.lineTotalKopecks,
              };
            }),
          },
        },
      });
    }

    await tx.orderEvent.createMany({
      data: scenario.events.map((event) => ({
        orderId: order.id,
        kind: event.kind,
        status: event.status,
        message: event.message,
        createdAt: event.at,
      })),
    });
  });
}
