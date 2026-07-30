import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { ReportsService } from './reports.service';

@ApiTags('Reports & Dashboard')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get dashboard summary: revenue, low stock, expiring FEFO batches' })
  getDashboardSummary() {
    return this.reportsService.getDashboardSummary();
  }

  @Get('revenue')
  @ApiOperation({ summary: 'Get revenue report by date range' })
  @ApiQuery({ name: 'startDate', required: true, description: 'YYYY-MM-DD', example: '2026-07-01' })
  @ApiQuery({ name: 'endDate', required: true, description: 'YYYY-MM-DD', example: '2026-07-31' })
  getRevenueReport(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.reportsService.getRevenueReport(startDate, endDate);
  }

  @Get('top-products')
  @ApiOperation({ summary: 'Get top selling products with ABC analysis classification' })
  @ApiQuery({ name: 'startDate', required: true, description: 'YYYY-MM-DD', example: '2026-07-01' })
  @ApiQuery({ name: 'endDate', required: true, description: 'YYYY-MM-DD', example: '2026-07-31' })
  getTopProducts(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.reportsService.getTopProducts(startDate, endDate);
  }
}