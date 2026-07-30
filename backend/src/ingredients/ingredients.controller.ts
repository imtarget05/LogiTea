import { Controller, Get, Post, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { IngredientsService } from './ingredients.service';

@ApiTags('Ingredients & Inventory')
@ApiBearerAuth()
@Controller('ingredients')
export class IngredientsController {
  constructor(private ingredientsService: IngredientsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all ingredients' })
  findAll() { return this.ingredientsService.findAll(); }

  @Get('batches')
  @ApiOperation({ summary: 'Get ingredient batches (FEFO sorted)' })
  @ApiQuery({ name: 'ingredient_id', required: false })
  findBatches(@Query('ingredient_id') ingredientId?: string) {
    return this.ingredientsService.findBatches(ingredientId);
  }

  @Post('batches')
  @ApiOperation({ summary: 'Create ingredient batch' })
  createBatch(@Body() dto: any) { return this.ingredientsService.createBatch(dto); }

  @Put('batches/:id')
  @ApiOperation({ summary: 'Update ingredient batch' })
  updateBatch(@Param('id') id: string, @Body() dto: any) {
    return this.ingredientsService.updateBatch(id, dto);
  }

  @Get('stock-movements')
  @ApiOperation({ summary: 'Get stock movements log' })
  findStockMovements() { return this.ingredientsService.findStockMovements(); }

  @Post('stock-movements')
  @ApiOperation({ summary: 'Create stock movement (in/out, FIFO/FEFO)' })
  createStockMovement(@Body() dto: any) { return this.ingredientsService.createStockMovement(dto); }

  @Get(':id')
  @ApiOperation({ summary: 'Get ingredient by ID' })
  findOne(@Param('id') id: string) { return this.ingredientsService.findById(id); }

  @Post()
  @ApiOperation({ summary: 'Create ingredient' })
  create(@Body() dto: any) { return this.ingredientsService.create(dto); }

  @Put(':id')
  @ApiOperation({ summary: 'Update ingredient' })
  update(@Param('id') id: string, @Body() dto: any) { return this.ingredientsService.update(id, dto); }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete ingredient' })
  remove(@Param('id') id: string) { return this.ingredientsService.remove(id); }
}