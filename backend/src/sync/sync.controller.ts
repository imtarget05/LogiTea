import { Controller, Get, Post, Put, Body, Query, Req, UseGuards } from '@nestjs/common';
import { SyncService, SyncConfig, InventorySheetRow } from './sync.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('sync')
@UseGuards(JwtAuthGuard)
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  /**
   * Push data from Google Sheets to InvenTrack
   */
  @Post('push')
  async pushFromSheet(
    @Req() req: any,
    @Body('rows') rows: InventorySheetRow[],
    @Body('warehouse_id') warehouseId: string,
    @Body('config') config: SyncConfig
  ) {
    const orgId = req.user.organization_id;
    return this.syncService.syncFromSheet(orgId, warehouseId, rows, config);
  }

  /**
   * Pull data from InvenTrack to Google Sheets format
   */
  @Post('pull')
  async pullToSheet(
    @Req() req: any,
    @Body('config') config: SyncConfig
  ) {
    const orgId = req.user.organization_id;
    return this.syncService.syncToSheet(orgId, config);
  }

  /**
   * Get sync configuration
   */
  @Get('config')
  async getSyncConfig(@Req() req: any) {
    const orgId = req.user.organization_id;
    return this.syncService.getSyncConfig(orgId);
  }

  /**
   * Update sync configuration
   */
  @Put('config')
  async updateSyncConfig(
    @Req() req: any,
    @Body() config: Partial<SyncConfig>
  ) {
    const orgId = req.user.organization_id;
    return this.syncService.updateSyncConfig(orgId, config);
  }

  /**
   * Get sync logs
   */
  @Get('logs')
  async getSyncLogs(@Req() req: any, @Query('limit') limit?: number) {
    const orgId = req.user.organization_id;
    return this.syncService.getSyncLogs(orgId, limit || 50);
  }
}