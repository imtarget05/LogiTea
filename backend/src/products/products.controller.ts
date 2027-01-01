import { Controller, Get, Post, Put, Delete, Body, Param, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ProductsService } from './products.service';

@ApiTags('Products')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private productsService: ProductsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all products' })
  findAll(@Req() req: any) { return this.productsService.findAll(req.user.organization_id); }

  @Get(':id')
  @ApiOperation({ summary: 'Get product by ID' })
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.productsService.findById(id, req.user.organization_id);
  }

  @Post()
  @ApiOperation({ summary: 'Create product' })
  create(@Body() dto: any, @Req() req: any) {
    return this.productsService.create(req.user.organization_id, dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update product' })
  update(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    return this.productsService.update(id, req.user.organization_id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete product' })
  remove(@Param('id') id: string, @Req() req: any) {
    return this.productsService.remove(id, req.user.organization_id);
  }
}