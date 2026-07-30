import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { TemplatesService, CreateTemplateDto } from './templates.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('templates')
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Get()
  async findAll(@Query('industry_type') industryType?: string) {
    return this.templatesService.findAll(industryType);
  }

  @Get(':id')
  async findById(@Param('id') id: string) {
    return this.templatesService.findById(id);
  }

  @Get('slug/:slug')
  async findBySlug(@Param('slug') slug: string) {
    return this.templatesService.getTemplateWithSheetMapping(slug);
  }

  @Get(':slug/sheet-template')
  async generateSheetTemplate(@Param('slug') slug: string) {
    return this.templatesService.generateSheetTemplate(slug);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  async create(@Body() dto: CreateTemplateDto) {
    return this.templatesService.create(dto);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  async update(@Param('id') id: string, @Body() dto: Partial<CreateTemplateDto>) {
    return this.templatesService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  async delete(@Param('id') id: string) {
    return this.templatesService.delete(id);
  }
}