import { Controller, Get, Post, Put, Delete, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { TemplatesService, CreateTemplateDto } from './templates.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('templates')
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Get()
  async findAll(@Req() req: any, @Query('industry_type') industryType?: string) {
    return this.templatesService.findAll(req.user.organization_id, industryType);
  }

  @Get(':id')
  async findById(@Param('id') id: string, @Req() req: any) {
    return this.templatesService.findById(req.user.organization_id, id);
  }

  @Get('slug/:slug')
  async findBySlug(@Param('slug') slug: string, @Req() req: any) {
    return this.templatesService.getTemplateWithSheetMapping(req.user.organization_id, slug);
  }

  @Get(':slug/sheet-template')
  async generateSheetTemplate(@Param('slug') slug: string, @Req() req: any) {
    return this.templatesService.generateSheetTemplate(req.user.organization_id, slug);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  async create(@Body() dto: CreateTemplateDto, @Req() req: any) {
    return this.templatesService.create(req.user.organization_id, dto);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  async update(@Param('id') id: string, @Body() dto: Partial<CreateTemplateDto>, @Req() req: any) {
    return this.templatesService.update(req.user.organization_id, id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  async delete(@Param('id') id: string, @Req() req: any) {
    return this.templatesService.delete(req.user.organization_id, id);
  }
}