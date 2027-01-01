import { Controller, Get, Post, Put, Delete, Body, Param, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { SuppliersService } from './suppliers.service';

@ApiTags('Suppliers')
@ApiBearerAuth()
@Controller('suppliers')
export class SuppliersController {
  constructor(private suppliersService: SuppliersService) {}

  @Get()
  @ApiOperation({ summary: 'Get all suppliers' })
  findAll(@Req() req: any) { return this.suppliersService.findAll(req.user.organization_id); }

  @Get(':id')
  @ApiOperation({ summary: 'Get supplier by ID' })
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.suppliersService.findById(id, req.user.organization_id);
  }

  @Post()
  @ApiOperation({ summary: 'Create supplier' })
  create(@Body() dto: any, @Req() req: any) {
    return this.suppliersService.create(req.user.organization_id, dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update supplier' })
  update(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    return this.suppliersService.update(id, req.user.organization_id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete supplier' })
  remove(@Param('id') id: string, @Req() req: any) {
    return this.suppliersService.remove(id, req.user.organization_id);
  }
}