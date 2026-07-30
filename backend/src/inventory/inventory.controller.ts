import { Controller, Get, Post, Body, Query, Req, UseGuards } from '@nestjs/common';
import { InventoryService, StockMovementDto, StockTransferDto, StockAdjustmentDto } from './inventory.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('inventory')
@UseGuards(JwtAuthGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  /**
   * Create stock movement (IN/OUT)
   */
  @Post('movements')
  async createMovement(@Req() req: any, @Body() dto: StockMovementDto) {
    const orgId = req.user.organization_id;
    const userId = req.user.id;
    return this.inventoryService.createMovement(orgId, dto, userId);
  }

  /**
   * Transfer stock between warehouses
   */
  @Post('transfer')
  async transfer(@Req() req: any, @Body() dto: StockTransferDto) {
    const orgId = req.user.organization_id;
    const userId = req.user.id;
    return this.inventoryService.transfer(orgId, dto, userId);
  }

  /**
   * Adjust stock quantity
   */
  @Post('adjustment')
  async adjust(@Req() req: any, @Body() dto: StockAdjustmentDto) {
    const orgId = req.user.organization_id;
    const userId = req.user.id;
    return this.inventoryService.adjust(orgId, dto, userId);
  }

  /**
   * Get stock movements
   */
  @Get('movements')
  async getMovements(
    @Req() req: any,
    @Query('warehouse_id') warehouseId?: string,
    @Query('product_id') productId?: string,
    @Query('movement_type') movementType?: string,
    @Query('start_date') startDate?: string,
    @Query('end_date') endDate?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number
  ) {
    const orgId = req.user.organization_id;
    return this.inventoryService.getMovements(orgId, {
      warehouse_id: warehouseId,
      product_id: productId,
      movement_type: movementType,
      start_date: startDate,
      end_date: endDate,
      limit: limit || 50,
      offset: offset || 0,
    });
  }

  /**
   * Get product stock history
   */
  @Get('product/:productId/stock')
  async getProductStock(@Req() req: any, @Query('productId') productId: string) {
    const orgId = req.user.organization_id;
    return this.inventoryService.getProductStock(orgId, productId);
  }

  /**
   * Get low stock products
   */
  @Get('low-stock')
  async getLowStockProducts(@Req() req: any) {
    const orgId = req.user.organization_id;
    return this.inventoryService.getLowStockProducts(orgId);
  }

  /**
   * Get inventory summary
   */
  @Get('summary')
  async getSummary(@Req() req: any) {
    const orgId = req.user.organization_id;
    return this.inventoryService.getSummary(orgId);
  }

  /**
   * Get stock batches (FEFO/expiry tracking)
   */
  @Get('batches')
  async getBatches(
    @Req() req: any,
    @Query('product_id') productId?: string
  ) {
    const orgId = req.user.organization_id;
    return this.inventoryService.getBatches(orgId, productId);
  }
}