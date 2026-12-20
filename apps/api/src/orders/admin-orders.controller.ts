import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiConflictResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminOrderDto, AdminOrderListItemDto, TransitionDto, UpdateItemDto } from './dto/admin.dto.js';
import { OrdersService } from './orders.service.js';

const CONFLICT = 'Действие недоступно в текущем состоянии заявки; причина — в поле message.';

/** Админка сотрудника. В прототипе без авторизации. */
@ApiTags('Админка')
@Controller('admin/orders')
export class AdminOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'Список заявок' })
  @ApiOkResponse({ type: [AdminOrderListItemDto] })
  list(): Promise<AdminOrderListItemDto[]> {
    return this.orders.listForAdmin();
  }

  @Get(':number')
  @ApiOperation({ summary: 'Заявка с журналом и доступными действиями' })
  @ApiOkResponse({ type: AdminOrderDto })
  get(@Param('number') number: string): Promise<AdminOrderDto> {
    return this.orders.getForAdmin(number);
  }

  @Post(':number/transitions')
  @HttpCode(200)
  @ApiOperation({ summary: 'Перевести заявку на следующий этап или отменить' })
  @ApiOkResponse({ type: AdminOrderDto })
  @ApiConflictResponse({ description: CONFLICT })
  transition(@Param('number') number: string, @Body() dto: TransitionDto): Promise<AdminOrderDto> {
    return this.orders.runAction(number, dto.action, dto.reason);
  }

  @Post(':number/offer')
  @HttpCode(200)
  @ApiOperation({ summary: 'Отправить предложение покупателю и выставить счёт' })
  @ApiOkResponse({ type: AdminOrderDto })
  @ApiConflictResponse({ description: CONFLICT })
  publishOffer(@Param('number') number: string): Promise<AdminOrderDto> {
    return this.orders.runAction(number, 'publish_offer');
  }

  @Patch(':number/items/:itemId')
  @ApiOperation({ summary: 'Сохранить подбор по позиции' })
  @ApiOkResponse({ type: AdminOrderDto })
  @ApiConflictResponse({ description: CONFLICT })
  updateItem(
    @Param('number') number: string,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: UpdateItemDto,
  ): Promise<AdminOrderDto> {
    return this.orders.updateItem(number, itemId, dto);
  }

  @Post(':number/invoices/:invoiceId/pay')
  @HttpCode(200)
  @ApiOperation({ summary: 'Отметить счёт оплаченным' })
  @ApiOkResponse({ type: AdminOrderDto })
  @ApiConflictResponse({ description: CONFLICT })
  payInvoice(
    @Param('number') number: string,
    @Param('invoiceId', ParseIntPipe) invoiceId: number,
  ): Promise<AdminOrderDto> {
    return this.orders.payInvoice(number, invoiceId);
  }
}
