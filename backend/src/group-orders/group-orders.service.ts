import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class GroupOrdersService {
  constructor(private supabase: SupabaseService) {}

  async findAll() {
    return this.supabase.query('group_orders', {
      select: '*, users(full_name), group_order_items(*, products(name))',
    });
  }

  async findById(id: string) {
    const { data, error } = await this.supabase.getClient()
      .from('group_orders')
      .select('*, users(full_name), group_order_items(*, products(name))')
      .eq('id', id)
      .single();
    if (error) throw error;
    return data;
  }

  async findByShareCode(shareCode: string) {
    const { data, error } = await this.supabase.getClient()
      .from('group_orders')
      .select('*, users(full_name), group_order_items(*, products(name))')
      .eq('share_code', shareCode)
      .single();
    if (error) throw new NotFoundException('Session not found');
    return data;
  }

  async createSession(dto: { creator_id?: string; name: string }) {
    const shareCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    return this.supabase.insert('group_orders', {
      ...dto,
      share_code: shareCode,
      status: 'open',
    });
  }

  async closeSession(id: string) {
    return this.supabase.update('group_orders', id, { status: 'closed' });
  }

  async addMemberItem(shareCode: string, dto: {
    customer_name: string;
    product_id: string;
    quantity: number;
    size?: string;
    options?: Record<string, any>;
    price: number;
    notes?: string;
  }) {
    const client = this.supabase.getClient();
    const { data: session, error: sessErr } = await client
      .from('group_orders')
      .select('id, status')
      .eq('share_code', shareCode)
      .single();

    if (sessErr || !session) throw new NotFoundException('Session not found for share code');
    if (session.status !== 'open') throw new BadRequestException('Group order session is closed');

    return this.supabase.insert('group_order_items', {
      group_order_id: session.id,
      ...dto,
      subtotal: dto.price * dto.quantity,
    });
  }

  async removeMemberItem(itemId: string) {
    return this.supabase.delete('group_order_items', itemId);
  }

  async calculateSplitBill(id: string) {
    const session = await this.findById(id);
    if (!session) throw new NotFoundException('Session not found');

    const items: any[] = session.group_order_items || [];
    const totalAmount = items.reduce((sum, item) => sum + Number(item.subtotal), 0);

    // Group by customer_name
    const byPerson: Record<string, { name: string; items: any[]; total: number }> = {};
    items.forEach(item => {
      const key = item.customer_name || 'Unknown';
      if (!byPerson[key]) byPerson[key] = { name: key, items: [], total: 0 };
      byPerson[key].items.push(item);
      byPerson[key].total += Number(item.subtotal);
    });

    const memberCount = Object.keys(byPerson).length || 1;
    const splitEvenly = totalAmount / memberCount;

    return {
      sessionId: id,
      sessionName: session.name,
      shareCode: session.share_code,
      status: session.status,
      totalAmount,
      memberCount,
      splitEvenly,
      byPerson: Object.values(byPerson),
    };
  }
}