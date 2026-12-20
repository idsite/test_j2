import { Controller, Get, Param, ParseIntPipe, Res, StreamableFile } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { InvoicePdfService } from '../invoices/invoice-pdf.service.js';
import { OrderDto } from './dto/order.dto.js';
import { OrdersService } from './orders.service.js';

/** Кабинет покупателя: только чтение. */
@ApiTags('Кабинет покупателя')
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly pdf: InvoicePdfService,
  ) {}

  @Get(':number')
  @ApiOperation({ summary: 'Заявка глазами покупателя' })
  @ApiOkResponse({ type: OrderDto })
  @ApiNotFoundResponse({ description: 'Заявка не найдена' })
  getOrder(@Param('number') number: string): Promise<OrderDto> {
    return this.orders.getForCustomer(number);
  }

  @Get(':number/invoices/:invoiceId/pdf')
  @ApiOperation({ summary: 'Скачать счёт в PDF' })
  @ApiProduces('application/pdf')
  @ApiOkResponse({ description: 'PDF-файл счёта', content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } } })
  @ApiNotFoundResponse({ description: 'Заявка или счёт не найдены' })
  async downloadInvoice(
    @Param('number') number: string,
    @Param('invoiceId', ParseIntPipe) invoiceId: number,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const { order, invoice } = await this.orders.getInvoiceWithOrder(number, invoiceId);
    const buffer = await this.pdf.render(order, invoice);
    const fileName = this.pdf.fileName(invoice);

    // filename — запасное ASCII-имя, filename* — настоящее имя с кириллицей (RFC 5987).
    const asciiName = `invoice-${invoice.number.replace(/[^\w.-]/g, '_')}.pdf`;
    response.set({
      'Content-Type': 'application/pdf',
      'Content-Length': String(buffer.length),
      'Content-Disposition': `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      // Счёт перевыпускается при изменении подбора — кэшировать его нельзя.
      'Cache-Control': 'no-store',
    });
    return new StreamableFile(buffer);
  }
}
