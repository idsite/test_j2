import { Module } from '@nestjs/common';
import { InvoicePdfService } from '../invoices/invoice-pdf.service.js';
import { AdminOrdersController } from './admin-orders.controller.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  controllers: [OrdersController, AdminOrdersController],
  providers: [OrdersService, InvoicePdfService],
})
export class OrdersModule {}
