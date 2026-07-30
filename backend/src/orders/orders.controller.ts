import { Controller, Get, Post, Delete, Body, Param, Patch } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { OrdersService } from './orders.service';

@ApiTags('Orders & POS')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private ordersService: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'Get all orders with items' })
  findAll() { return this.ordersService.findAll(); }

  @Get('today')
  @ApiOperation({ summary: 'Get today orders (POS dashboard)' })
  findToday() { return this.ordersService.findToday(); }

  @Get(':id')
  @ApiOperation({ summary: 'Get order details by ID' })
  findOne(@Param('id') id: string) { return this.ordersService.findById(id); }

  @Post()
  @ApiOperation({ summary: 'Create order (checkout from POS), inserts items atomically' })
  create(@Body() dto: any) { return this.ordersService.create(dto); }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update order status (pending/paid/cancelled)' })
  updateStatus(@Param('id') id: string, @Body('status') status: string) {
    return this.ordersService.updateStatus(id, status);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Cancel/delete order' })
  remove(@Param('id') id: string) { return this.ordersService.remove(id); }
}