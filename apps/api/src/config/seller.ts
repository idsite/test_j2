/**
 * Реквизиты продавца и правила нумерации счетов.
 * Значения взяты из образца materials/invoice-demo.pdf: организация вымышленная, счета учебные.
 */
export const seller = {
  name: 'ООО Учебный поставщик',
  nameNote: 'вымышленная организация',
  bankDetailsNote: 'Банковские реквизиты не указаны: документ учебный.',
  vatNote: 'Учебная сумма; отдельное начисление НДС не предусмотрено.',
  /** Все счета прототипа учебные. */
  invoicesAreTraining: true,
  invoiceNote: 'Учебный счёт. Не для реальных платежей.',
  invoicePrefix: 'DEMO-',
} as const;

/** Первый счёт по заявке — DEMO-853933, перевыпущенные — DEMO-853933-2, -3 и так далее. */
export function invoiceNumberFor(orderNumber: string, existingInvoicesCount: number): string {
  const base = `${seller.invoicePrefix}${orderNumber}`;
  return existingInvoicesCount === 0 ? base : `${base}-${existingInvoicesCount + 1}`;
}
