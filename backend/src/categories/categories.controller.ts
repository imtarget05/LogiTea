import { Controller, Get, Post, Put, Delete, Body, Param, Req, UseGuards } from '@nestjs/common';
import { CategoriesService, CreateCategoryDto, UpdateCategoryDto } from './categories.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('categories')
@UseGuards(JwtAuthGuard)
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Post()
  async create(@Body() dto: CreateCategoryDto, @Req() req: any) {
    return this.categoriesService.create(req.user.organization_id, dto);
  }

  @Get()
  async findByOrganization(@Req() req: any) {
    return this.categoriesService.findByOrganization(req.user.organization_id);
  }

  @Get('tree')
  async getTree(@Req() req: any) {
    return this.categoriesService.getTree(req.user.organization_id);
  }

  @Get(':id')
  async findById(@Param('id') id: string, @Req() req: any) {
    return this.categoriesService.findById(id, req.user.organization_id);
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateCategoryDto, @Req() req: any) {
    return this.categoriesService.update(id, req.user.organization_id, dto);
  }

  @Delete(':id')
  async delete(@Param('id') id: string, @Req() req: any) {
    return this.categoriesService.delete(id, req.user.organization_id);
  }
}