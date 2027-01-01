import { Controller, Get, Post, Body, Param, Query, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { AuditLogsService } from './audit-logs.service';

@ApiTags('Audit Logs')
@ApiBearerAuth()
@Controller('audit-logs')
export class AuditLogsController {
  constructor(private auditLogsService: AuditLogsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all audit logs (newest first)' })
  findAll(@Req() req: any) { return this.auditLogsService.findAll(req.user.organization_id); }

  @Get('user/:userId')
  @ApiOperation({ summary: 'Get audit logs by user' })
  findByUser(@Param('userId') userId: string, @Req() req: any) {
    return this.auditLogsService.findByUser(req.user.organization_id, userId);
  }

  @Get('table/:tableName')
  @ApiOperation({ summary: 'Get audit logs by table name' })
  findByTable(@Param('tableName') tableName: string, @Req() req: any) {
    return this.auditLogsService.findByTable(req.user.organization_id, tableName);
  }

  @Post()
  @ApiOperation({ summary: 'Create audit log entry' })
  create(@Body() dto: any, @Req() req: any) {
    return this.auditLogsService.create(req.user.organization_id, req.user.id, dto);
  }
}