import { Controller, Get, Post, Put, Delete, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  async findByUser(@Req() req: any, @Query('unreadOnly') unreadOnly?: string) {
    const userId = req.user.id;
    return this.notificationsService.findByUser(
      req.user.organization_id,
      userId,
      unreadOnly === 'true',
    );
  }

  @Get('unread-count')
  async getUnreadCount(@Req() req: any) {
    const userId = req.user.id;
    return this.notificationsService.getUnreadCount(req.user.organization_id, userId);
  }

  @Put(':id/read')
  async markAsRead(@Param('id') id: string, @Req() req: any) {
    return this.notificationsService.markAsRead(
      req.user.organization_id,
      req.user.id,
      id,
    );
  }

  @Post('mark-all-read')
  async markAllAsRead(@Req() req: any) {
    const userId = req.user.id;
    await this.notificationsService.markAllAsRead(req.user.organization_id, userId);
    return { success: true };
  }

  @Delete(':id')
  async delete(@Param('id') id: string, @Req() req: any) {
    await this.notificationsService.delete(req.user.organization_id, req.user.id, id);
    return { success: true };
  }
}