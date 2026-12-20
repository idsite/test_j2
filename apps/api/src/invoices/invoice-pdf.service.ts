import { Injectable } from '@nestjs/common';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pdfmake from 'pdfmake';
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces.js';
import { seller } from '../config/seller.js';
import type { InvoiceRecord, OrderRecord } from '../orders/order.mapper.js';

/** Шрифт с кириллицей лежит в apps/api/assets/fonts (путь одинаков для src/ и dist/). */
const FONTS_DIR = fileURLToPath(new URL('../../assets/fonts/', import.meta.url));

const COLORS = {
  text: '#1f2a44',
  muted: '#6b7280',
  headerFill: '#e8edf5',
  rowLine: '#d8dee9',
  warningFill: '#fff4d6',
  warningLine: '#f0c36d',
} as const;

const PAYMENT_STATE: Record<InvoiceRecord['status'], string> = {
  issued: 'не оплачено',
  paid: 'оплачено',
  void: 'счёт аннулирован',
};

/** В PDF используем обычные пробелы: так цифры одинаково выглядят в любом просмотрщике. */
const plainSpaces = (value: string): string => value.replace(/[\u00a0\u202f]/g, ' ');

const money = (kopecks: number): string =>
  plainSpaces(
    new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(kopecks / 100),
  );

const quantity = (value: number): string => plainSpaces(new Intl.NumberFormat('ru-RU').format(value));

const date = (value: Date): string =>
  new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Moscow' }).format(
    value,
  );

const positionsWord = (count: number): string => {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'подобранная позиция';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'подобранные позиции';
  return 'подобранных позиций';
};

@Injectable()
export class InvoicePdfService {
  constructor() {
    pdfmake.setFonts({
      Roboto: {
        normal: join(FONTS_DIR, 'Roboto-Regular.ttf'),
        bold: join(FONTS_DIR, 'Roboto-Medium.ttf'),
        italics: join(FONTS_DIR, 'Roboto-Italic.ttf'),
        bolditalics: join(FONTS_DIR, 'Roboto-MediumItalic.ttf'),
      },
    });
    // Счёт собирается только из данных БД: внешние ссылки запрещены, с диска читаем лишь шрифты.
    pdfmake.setUrlAccessPolicy(() => false);
    pdfmake.setLocalAccessPolicy((path) => path.startsWith(FONTS_DIR));
  }

  async render(order: OrderRecord, invoice: InvoiceRecord): Promise<Buffer> {
    return pdfmake.createPdf(this.definition(order, invoice)).getBuffer();
  }

  /** Имя файла для скачивания: «Счёт DEMO-853933.pdf». */
  fileName(invoice: InvoiceRecord): string {
    return `Счёт ${invoice.number}.pdf`;
  }

  /** Макет повторяет образец materials/invoice-demo.pdf, но строится из данных БД. */
  private definition(order: OrderRecord, invoice: InvoiceRecord): TDocumentDefinitions {
    const training = invoice.isTraining;
    const { customer } = order;
    const disclaimer = 'Учебный документ / Вымышленные реквизиты / Не для реальных платежей';

    const invoicedItemIds = new Set(invoice.lines.map((line) => line.orderItemId));
    const notInvoiced = order.items.filter((item) => !invoicedItemIds.has(item.id));

    const headerCell = (text: string, alignment: 'left' | 'right' = 'left'): TableCell => ({
      text,
      bold: true,
      alignment,
      fillColor: COLORS.headerFill,
      margin: [0, 5, 0, 5],
    });
    const cell = (text: Content, alignment: 'left' | 'right' = 'left'): TableCell => ({
      text,
      alignment,
      margin: [0, 5, 0, 5],
    });
    // Артикул — в той же ячейке, что и название: счёт на десять позиций помещается на одну страницу.
    const nameCell = (name: string, sku: string | null): TableCell =>
      cell(sku ? [name, { text: `   арт.\u00a0${sku}`, color: COLORS.muted, fontSize: 8 }] : name);

    const notes: Content[] = [];
    for (const item of notInvoiced) {
      const reason =
        item.status === 'pending'
          ? 'ожидает подбора'
          : item.status === 'unavailable'
            ? 'не можем предложить'
            : 'оплачена по другому счёту';
      notes.push({
        text: `Позиция ${item.position}: ${item.clientName}, ${quantity(item.quantity.toNumber())} ${item.unit} — ${reason}, в этот счёт и его итог не включена.`,
        margin: [0, 0, 0, 3],
      });
    }

    const summary = [
      notInvoiced.length > 0
        ? `В счёт включены только ${invoice.lines.length} ${positionsWord(invoice.lines.length)}.`
        : `В счёт включены все позиции заявки: ${invoice.lines.length}.`,
      `Статус оплаты: ${PAYMENT_STATE[invoice.status]}.`,
      invoice.replacesNumber ? `Счёт заменяет ранее выставленный ${invoice.replacesNumber}.` : null,
    ]
      .filter(Boolean)
      .join(' ');

    return {
      pageSize: 'A4',
      pageMargins: [48, 48, 48, 56],
      info: {
        title: `${training ? 'Учебный счёт' : 'Счёт'} ${invoice.number}`,
        subject: `Заявка №${order.number}`,
      },
      defaultStyle: { font: 'Roboto', fontSize: 9, color: COLORS.text, lineHeight: 1.25 },
      footer: (currentPage: number): Content => ({
        columns: [
          { text: training ? disclaimer : `Счёт ${invoice.number}`, color: COLORS.muted, fontSize: 8 },
          { text: String(currentPage), alignment: 'right', color: COLORS.muted, fontSize: 8, width: 30 },
        ],
        margin: [48, 16, 48, 0],
      }),
      content: [
        { text: training ? 'УЧЕБНЫЙ СЧЁТ' : 'СЧЁТ НА ОПЛАТУ', fontSize: 22, bold: true, margin: [8, 0, 0, 6] },
        {
          text: `${invoice.number} / Заявка №${order.number} / от ${date(invoice.issuedAt)}`,
          bold: true,
          fontSize: 10,
          margin: [8, 0, 0, 14],
        },
        ...(training
          ? [
              {
                table: {
                  widths: ['*'],
                  body: [[{ text: 'ВЫМЫШЛЕННЫЕ ДАННЫЕ. НЕ ДЛЯ РЕАЛЬНЫХ ПЛАТЕЖЕЙ.', bold: true, margin: [8, 8, 8, 8] }]],
                },
                layout: {
                  hLineColor: () => COLORS.warningLine,
                  vLineColor: () => COLORS.warningLine,
                  hLineWidth: () => 0.75,
                  vLineWidth: () => 0.75,
                  fillColor: () => COLORS.warningFill,
                },
                margin: [0, 0, 0, 16],
              } satisfies Content,
            ]
          : []),
        {
          stack: [
            `Поставщик: ${seller.name} (${seller.nameNote}).`,
            `Плательщик: ${customer.name}`,
            `${customer.isFictional ? 'Тестовые ИНН' : 'ИНН'} ${customer.inn}${customer.kpp ? ` / КПП ${customer.kpp}` : ''}`,
            `${customer.address} / ${customer.email}`,
            seller.bankDetailsNote,
          ],
          fontSize: 10,
          lineHeight: 1.4,
          margin: [8, 0, 0, 16],
        },
        {
          table: {
            headerRows: 1,
            widths: [16, '*', 46, 58, 68],
            body: [
              [
                headerCell('№'),
                headerCell('Товар поставщика'),
                headerCell('Кол-во'),
                headerCell('Цена, руб.', 'right'),
                headerCell('Сумма, руб.', 'right'),
              ],
              ...invoice.lines.map((line, index) => [
                cell(String(index + 1)),
                nameCell(line.name, line.sku),
                cell(`${quantity(line.quantity.toNumber())} ${line.unit}`),
                cell(money(line.unitPriceKopecks), 'right'),
                cell(money(line.lineTotalKopecks), 'right'),
              ]),
            ],
          },
          layout: {
            hLineWidth: (index: number) => (index === 0 ? 0 : 0.5),
            vLineWidth: () => 0,
            hLineColor: () => COLORS.rowLine,
            paddingLeft: () => 6,
            paddingRight: () => 6,
            paddingTop: () => 0,
            paddingBottom: () => 0,
          },
        },
        {
          // Итог и пояснения не разрываем между страницами.
          unbreakable: true,
          stack: [
            {
              text: `Итого к оплате: ${money(invoice.totalKopecks)} руб.`,
              fontSize: 18,
              bold: true,
              alignment: 'right',
              margin: [0, 16, 6, 2],
            },
            { text: seller.vatNote, margin: [8, 0, 0, 12] },
            { stack: notes, margin: [8, 0, 0, 2] },
            { text: summary, margin: [8, 0, 0, 0] },
          ],
        },
      ],
    };
  }
}
