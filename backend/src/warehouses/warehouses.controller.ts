import { Controller, Get, Post, Put, Delete, Body, Param, Req, UseGuards } from '@nestjs/common';
import { WarehousesService, CreateWarehouseDto, UpdateWarehouseDto } from './warehouses.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('warehouses')
@UseGuards(JwtAuthGuard)
export class WarehousesController {
  constructor(private readonly warehousesService: WarehousesService) {}

  @Post()
  async create(@Body() dto: CreateWarehouseDto, @Req() req: any) {
    return this.warehousesService.create(req.user.organization_id, dto);
  }

  @Get()
  async findByOrganization(@Req() req: any) {
    return this.warehousesService.findByOrganization(req.user.organization_id);
  }

  @Get(':id')
  async findById(@Param('id') id: string, @Req() req: any) {
    return this.warehousesService.findById(id, req.user.organization_id);
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateWarehouseDto, @Req() req: any) {
    return this.warehousesService.update(id, req.user.organization_id, dto);
  }

  @Delete(':id')
  async delete(@Param('id') id: string, @Req() req: any) {
    return this.warehousesService.delete(id, req.user.organization_id);
  }

  @Get(':id/stats')
  async getStats(@Param('id') id: string, @Req() req: any) {
    return this.warehousesService.getStats(id, req.user.organization_id);
  }
}