import { Injectable, BadRequestException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class OrdersService {
  constructor(private supabase: SupabaseService) {}

  async findAll() {
    return this.supabase.query('orders', {
      select: '*, users(full_name), order_items(*, products(name))',
    });
  }

  async findById(id: string) {
    const { data, error } = await this.supabase.getClient()
      .from('orders')
      .select('*, users(full_name), order_items(*, products(name))')
      .eq('id', id)
      .single();
    if (error) throw error;
    return data;
  }

  async findToday() {
    const today = new Date().toISOString().split('T')[0];
    const { data, error } = await this.supabase.getClient()
      .from('orders')
      .select('*, order_items(*, products(name))')
      .gte('created_at', `${today}T00:00:00`)
      .lte('created_at', `${today}T23:59:59`)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  }

  async create(dto: any) {
    const client = this.supabase.getClient();
    const { items, ...orderData } = dto;

    // Insert order first, then items. Use RPC/DB function for true atomicity in production.
    const { data: order, error: orderErr } = await client
      .from('orders')
      .insert(orderData)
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
        await client.from('orders').delete().eq('id', order.id);
        throw new BadRequestException(itemsErr.message);
      }
    }

    // TODO Phase 4: deduct ingredient stock (FEFO) per order_items recipe
    return this.findById(order.id);
  }

  async updateStatus(id: string, status: string) {
    return this.supabase.update('orders', id, { status });
  }

  async remove(id: string) {
    return this.supabase.delete('orders', id);
  }
}