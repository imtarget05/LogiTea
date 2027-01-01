import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class OrdersService {
  constructor(private supabase: SupabaseService) {}

  async findAll(orgId: string) {
    return this.supabase.query('orders', {
      select: '*, users(full_name), order_items(*, products(name))',
      eq: { organization_id: orgId },
    });
  }

  async findById(id: string, orgId: string) {
    const { data, error } = await this.supabase.getClient()
      .from('orders')
      .select('*, users(full_name), order_items(*, products(name))')
      .eq('id', id)
      .eq('organization_id', orgId)
      .single();
    if (error) throw error;
    return data;
  }

  async findToday(orgId: string) {
    const today = new Date().toISOString().split('T')[0];
    const { data, error } = await this.supabase.getClient()
      .from('orders')
      .select('*, order_items(*, products(name))')
      .gte('created_at', `${today}T00:00:00`)
      .lte('created_at', `${today}T23:59:59`)
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  }

  async create(orgId: string, userId: string, dto: any) {
    const client = this.supabase.getClient();
    const { items, ...orderData } = dto;

    // Insert order first, then items. Use RPC/DB function for true atomicity in production.
    const { data: order, error: orderErr } = await client
      .from('orders')
      .insert({ ...orderData, organization_id: orgId, user_id: userId })
      .select()
      .single();

    if (orderErr) throw new BadRequestException(orderErr.message);

    if (items && items.length > 0) {
      const itemsToInsert = items.map((item: any) => ({
        ...item,
        order_id: order.id,
      }));
      const { error: itemsErr } = await client.from('order_items').insert(itemsToInsert);
      if (itemsErr) {
        // Cleanup order to maintain consistency
        await client.from('orders').delete().eq('id', order.id).eq('organization_id', orgId);
        throw new BadRequestException(itemsErr.message);
      }
    }

    // TODO Phase 4: deduct ingredient stock (FEFO) per order_items recipe
    return this.findById(order.id, orgId);
  }

  async updateStatus(id: string, orgId: string, status: string) {
    const { data, error } = await this.supabase.getClient()
      .from('orders')
      .update({ status })
      .eq('id', id)
      .eq('organization_id', orgId)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundException('Order not found');
    return data;
  }

  async remove(id: string, orgId: string) {
    const { error, count } = await this.supabase.getClient()
      .from('orders')
      .delete({ count: 'exact' })
      .eq('id', id)
      .eq('organization_id', orgId);
    if (error) throw error;
    if (!count) throw new NotFoundException('Order not found');
    return true;
  }
}