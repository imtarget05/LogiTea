import { Controller, Get, Post, Put, Delete, Body, Param, Query, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { IngredientsService } from './ingredients.service';

@ApiTags('Ingredients & Inventory')
@ApiBearerAuth()
@Controller('ingredients')
export class IngredientsController {
  constructor(private ingredientsService: IngredientsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all ingredients' })
  findAll(@Req() req: any) {
    return this.ingredientsService.findAll(req.user.organization_id);
  }

  @Get('batches')
  @ApiOperation({ summary: 'Get ingredient batches (FEFO sorted)' })
  @ApiQuery({ name: 'ingredient_id', required: false })
  findBatches(@Req() req: any, @Query('ingredient_id') ingredientId?: string) {
    return this.ingredientsService.findBatches(req.user.organization_id, ingredientId);
  }

  @Post('batches')
  @ApiOperation({ summary: 'Create ingredient batch' })
  createBatch(@Body() dto: any, @Req() req: any) {
    return this.ingredientsService.createBatch(req.user.organization_id, dto);
  }

  @Put('batches/:id')
  @ApiOperation({ summary: 'Update ingredient batch' })
  updateBatch(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    return this.ingredientsService.updateBatch(req.user.organization_id, id, dto);
  }

  @Get('stock-movements')
  @ApiOperation({ summary: 'Get stock movements log' })
  findStockMovements(@Req() req: any) {
    return this.ingredientsService.findStockMovements(req.user.organization_id);
  }

  @Post('stock-movements')
  @ApiOperation({ summary: 'Create stock movement (in/out, FIFO/FEFO)' })
  createStockMovement(@Body() dto: any, @Req() req: any) {
    return this.ingredientsService.createStockMovement(
      req.user.organization_id,
      req.user.id,
      dto,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get ingredient by ID' })
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.ingredientsService.findById(req.user.organization_id, id);
  }

  @Post()
  @ApiOperation({ summary: 'Create ingredient' })
  create(@Body() dto: any, @Req() req: any) {
    return this.ingredientsService.create(req.user.organization_id, dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update ingredient' })
  update(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    return this.ingredientsService.update(req.user.organization_id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete ingredient' })
  remove(@Param('id') id: string, @Req() req: any) {
    return this.ingredientsService.remove(req.user.organization_id, id);
  }
}