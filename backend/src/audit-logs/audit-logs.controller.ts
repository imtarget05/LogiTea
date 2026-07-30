import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { AuditLogsService } from './audit-logs.service';

@ApiTags('Audit Logs')
@ApiBearerAuth()
@Controller('audit-logs')
export class AuditLogsController {
  constructor(private auditLogsService: AuditLogsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all audit logs (newest first)' })
  findAll() { return this.auditLogsService.findAll(); }

  @Get('user/:userId')
  @ApiOperation({ summary: 'Get audit logs by user' })
  findByUser(@Param('userId') userId: string) {
    return this.auditLogsService.findByUser(userId);
  }

  @Get('table/:tableName')
  @ApiOperation({ summary: 'Get audit logs by table name' })
  findByTable(@Param('tableName') tableName: string) {
    return this.auditLogsService.findByTable(tableName);
  }

  @Post()
  @ApiOperation({ summary: 'Create audit log entry' })
  create(@Body() dto: any) { return this.auditLogsService.create(dto); }
}