import { Controller, Get, Post, Put, Delete, Body, Param, Req, ForbiddenException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Get all users' })
  findAll(@Req() req: any) {
    return this.usersService.findAll(req.user.organization_id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user by ID' })
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.usersService.findById(id, req.user.organization_id);
  }

  @Post()
  @ApiOperation({ summary: 'Create user' })
  create(@Body() dto: any, @Req() req: any) {
    this.requireOrgAdmin(req.user.role);
    return this.usersService.create(req.user.organization_id, dto, req.user.role);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update user' })
  update(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    this.requireOrgAdmin(req.user.role);
    return this.usersService.update(id, req.user.organization_id, dto, req.user.role);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete user' })
  remove(@Param('id') id: string, @Req() req: any) {
    this.requireOrgAdmin(req.user.role);
    return this.usersService.remove(id, req.user.organization_id, req.user.role);
  }

  private requireOrgAdmin(role: string) {
    if (role !== 'OWNER' && role !== 'ADMIN') {
      throw new ForbiddenException('Organization administrator role required');
    }
  }
}