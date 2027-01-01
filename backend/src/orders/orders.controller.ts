import { Controller, Get, Post, Delete, Body, Param, Patch, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { OrdersService } from './orders.service';

@ApiTags('Orders & POS')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private ordersService: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'Get all orders with items' })
  findAll(@Req() req: any) { return this.ordersService.findAll(req.user.organization_id); }

  @Get('today')
  @ApiOperation({ summary: 'Get today orders (POS dashboard)' })
  findToday(@Req() req: any) { return this.ordersService.findToday(req.user.organization_id); }

  @Get(':id')
  @ApiOperation({ summary: 'Get order details by ID' })
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.ordersService.findById(id, req.user.organization_id);
  }

  @Post()
  @ApiOperation({ summary: 'Create order (checkout from POS), inserts items atomically' })
  create(@Body() dto: any, @Req() req: any) {
    return this.ordersService.create(req.user.organization_id, req.user.id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update order status (pending/paid/cancelled)' })
  updateStatus(@Param('id') id: string, @Body('status') status: string, @Req() req: any) {
    return this.ordersService.updateStatus(id, req.user.organization_id, status);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Cancel/delete order' })
  remove(@Param('id') id: string, @Req() req: any) {
    return this.ordersService.remove(id, req.user.organization_id);
  }
}