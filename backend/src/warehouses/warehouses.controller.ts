import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { WarehousesService, CreateWarehouseDto, UpdateWarehouseDto } from './warehouses.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('warehouses')
@UseGuards(JwtAuthGuard)
export class WarehousesController {
  constructor(private readonly warehousesService: WarehousesService) {}

  @Post()
  async create(@Body() dto: CreateWarehouseDto) {
    return this.warehousesService.create(dto);
  }

  @Get()
  async findByOrganization(@Query('organization_id') orgId: string) {
    return this.warehousesService.findByOrganization(orgId);
  }

  @Get(':id')
  async findById(@Param('id') id: string) {
    return this.warehousesService.findById(id);
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateWarehouseDto) {
    return this.warehousesService.update(id, dto);
  }

  @Delete(':id')
  async delete(@Param('id') id: string) {
    return this.warehousesService.delete(id);
  }

  @Get(':id/stats')
  async getStats(@Param('id') id: string) {
    return this.warehousesService.getStats(id);
  }
}