import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

export interface CreateNotificationDto {
  organization_id: string;
  user_id: string;
  type: string;
  title: string;
  message?: string;
  data?: Record<string, any>;
}

@Injectable()
export class NotificationsService {
  constructor(private supabase: SupabaseService) {}

  async create(dto: CreateNotificationDto): Promise<any> {
    const notification = await this.supabase.insert('notifications', dto);
    if (!notification || notification.length === 0) {
      throw new Error('Failed to create notification');
    }
    return notification[0];
  }

  async findByUser(
    orgId: string,
    userId: string,
    unreadOnly: boolean = false,
  ): Promise<any[]> {
    let query = this.supabase.getClient()
      .from('notifications')
      .select('*')
      .eq('organization_id', orgId)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (unreadOnly) {
      query = query.eq('is_read', false);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async markAsRead(orgId: string, userId: string, id: string): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', id)
      .eq('organization_id', orgId)
      .eq('user_id', userId)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundException('Notification not found');
    return data;
  }

  async markAllAsRead(orgId: string, userId: string): Promise<void> {
    const { error } = await this.supabase.getClient()
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('organization_id', orgId)
      .eq('user_id', userId)
      .eq('is_read', false);

    if (error) throw error;
  }

  async delete(orgId: string, userId: string, id: string): Promise<void> {
    const { error } = await this.supabase.getClient()
      .from('notifications')
      .delete()
      .eq('id', id)
      .eq('organization_id', orgId)
      .eq('user_id', userId);

    if (error) throw error;
  }

  async getUnreadCount(orgId: string, userId: string): Promise<number> {
    const { count, error } = await this.supabase.getClient()
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('organization_id', orgId)
      .eq('user_id', userId)
      .eq('is_read', false);

    if (error) throw error;
    return count || 0;
  }

  /**
   * Create low stock alert notifications
   */
  async createLowStockAlerts(orgId: string): Promise<void> {
    // Get users who should receive notifications (ADMIN, MANAGER, OWNER)
    const { data: users } = await this.supabase.getClient()
      .from('users')
      .select('id')
      .eq('organization_id', orgId)
      .in('role', ['OWNER', 'ADMIN', 'MANAGER']);

    if (!users || users.length === 0) return;

    // Get low stock products
    const { data: lowStockProducts } = await this.supabase.getClient()
      .from('products')
      .select('name, sku, quantity_on_hand, min_stock_level')
      .eq('organization_id', orgId)
      .eq('is_active', true)
      .eq('is_tracked', true)
      .lte('quantity_available', this.supabase.getClient()
        .from('products')
        .select('min_stock_level')
      )
      .limit(10);

    if (!lowStockProducts || lowStockProducts.length === 0) return;

    // Create notifications for each user
    for (const user of users) {
      await this.create({
        organization_id: orgId,
        user_id: user.id,
        type: 'LOW_STOCK',
        title: 'Cảnh báo tồn kho thấp',
        message: `${lowStockProducts.length} sản phẩm có tồn kho thấp hơn mức tối thiểu`,
        data: { products: lowStockProducts },
      });
    }
  }
}