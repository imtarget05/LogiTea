import { Controller, Get, Post, Delete, Body, Param, Patch, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { GroupOrdersService } from './group-orders.service';
import { Public } from '../auth/public.decorator';

@ApiTags('Group Orders & Split Bill')
@Controller('group-orders')
export class GroupOrdersController {
  constructor(private groupOrdersService: GroupOrdersService) {}

  @Get()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all group order sessions (Admin)' })
  findAll(@Req() req: any) { return this.groupOrdersService.findAll(req.user.organization_id); }

  @Get('share/:shareCode')
  @Public()
  @ApiOperation({ summary: 'Public: Get session by share code (no auth — for customers)' })
  findByShareCode(@Param('shareCode') shareCode: string) {
    return this.groupOrdersService.findByShareCode(shareCode);
  }

  @Get(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get group order session by ID' })
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.groupOrdersService.findById(id, req.user.organization_id);
  }

  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create group order session (generates share_code)' })
  createSession(@Body() dto: { name: string }, @Req() req: any) {
    return this.groupOrdersService.createSession(req.user.organization_id, req.user.id, dto);
  }

  @Patch(':id/close')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Close group order session' })
  closeSession(@Param('id') id: string, @Req() req: any) {
    return this.groupOrdersService.closeSession(id, req.user.organization_id);
  }

  @Post('share/:shareCode/items')
  @Public()
  @ApiOperation({ summary: 'Public: Add item to session via share code (no auth — for customers)' })
  addMemberItem(@Param('shareCode') shareCode: string, @Body() dto: any) {
    return this.groupOrdersService.addMemberItem(shareCode, dto);
  }

  @Delete('items/:itemId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove item from group order session' })
  removeMemberItem(@Param('itemId') itemId: string, @Req() req: any) {
    return this.groupOrdersService.removeMemberItem(itemId, req.user.organization_id);
  }

  @Get(':id/split-bill')
  @ApiOperation({ summary: 'Calculate split bill: evenly and per-person breakdown' })
  calculateSplitBill(@Param('id') id: string, @Req() req: any) {
    return this.groupOrdersService.calculateSplitBill(id, req.user.organization_id);
  }
}