import { Controller, Get, Post, Put, Delete, Body, Param, Req, UseGuards } from '@nestjs/common';
import { OrganizationsService, CreateOrganizationDto, UpdateOrganizationDto } from './organizations.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('organizations')
@UseGuards(JwtAuthGuard)
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Post()
  async create(@Body() dto: CreateOrganizationDto, @Req() req: any) {
    return this.organizationsService.create(dto, req.user.id);
  }

  @Get()
  async findAll(@Req() req: any) {
    return this.organizationsService.findAll(req.user.organization_id);
  }

  @Get(':id')
  async findById(@Param('id') id: string, @Req() req: any) {
    return this.organizationsService.findById(id, req.user.organization_id);
  }

  @Get('slug/:slug')
  async findBySlug(@Param('slug') slug: string, @Req() req: any) {
    return this.organizationsService.findBySlug(slug, req.user.organization_id);
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateOrganizationDto, @Req() req: any) {
    return this.organizationsService.update(id, req.user.organization_id, dto);
  }

  @Delete(':id')
  async delete(@Param('id') id: string, @Req() req: any) {
    return this.organizationsService.delete(id, req.user.organization_id);
  }

  @Get(':id/stats')
  async getStats(@Param('id') id: string, @Req() req: any) {
    return this.organizationsService.getStats(id, req.user.organization_id);
  }

  @Post(':id/apply-template')
  async applyTemplate(@Param('id') id: string, @Body('template_slug') templateSlug: string, @Req() req: any) {
    return this.organizationsService.applyTemplate(id, req.user.organization_id, templateSlug);
  }
}