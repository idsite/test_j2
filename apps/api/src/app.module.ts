import { Module } from '@nestjs/common';
import { DemoModule } from './demo/demo.module.js';
import { HealthController } from './health.controller.js';
import { OrdersModule } from './orders/orders.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [PrismaModule, OrdersModule, DemoModule],
  controllers: [HealthController],
})
export class AppModule {}
