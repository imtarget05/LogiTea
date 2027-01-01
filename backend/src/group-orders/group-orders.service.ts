import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class GroupOrdersService {
  constructor(private supabase: SupabaseService) {}

  async findAll(orgId: string) {
    return this.supabase.query('group_orders', {
      select: '*, users(full_name), group_order_items(*, products(name))',
      eq: { organization_id: orgId },
    });
  }

  async findById(id: string, orgId: string) {
    const { data, error } = await this.supabase.getClient()
      .from('group_orders')
      .select('*, users(full_name), group_order_items(*, products(name))')
      .eq('id', id)
      .eq('organization_id', orgId)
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

  async createSession(orgId: string, userId: string, dto: { name: string }) {
    const shareCode = randomBytes(24).toString('base64url');
    return this.supabase.insert('group_orders', {
      ...dto,
      organization_id: orgId,
      creator_id: userId,
      share_code: shareCode,
      status: 'open',
    });
  }

  async closeSession(id: string, orgId: string) {
    const { data, error } = await this.supabase.getClient()
      .from('group_orders')
      .update({ status: 'closed' })
      .eq('id', id)
      .eq('organization_id', orgId)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundException('Session not found');
    return data;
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
    if (typeof dto.customer_name !== 'string' || !dto.customer_name.trim()) {
      throw new BadRequestException('customer_name is required');
    }
    if (typeof dto.product_id !== 'string' || !dto.product_id) {
      throw new BadRequestException('product_id is required');
    }
    const client = this.supabase.getClient();
    const { data: session, error: sessErr } = await client
      .from('group_orders')
      .select('id, status, organization_id')
      .eq('share_code', shareCode)
      .single();

    if (sessErr || !session) throw new NotFoundException('Session not found for share code');
    if (session.status !== 'open') throw new BadRequestException('Group order session is closed');
    if (!Number.isInteger(dto.quantity) || dto.quantity < 1 || dto.quantity > 100) {
      throw new BadRequestException('quantity must be an integer between 1 and 100');
    }

    const { data: product, error: productError } = await client
      .from('products')
      .select('id, selling_price')
      .eq('id', dto.product_id)
      .eq('organization_id', session.organization_id)
      .eq('is_active', true)
      .maybeSingle();
    if (productError) throw productError;
    if (!product) throw new NotFoundException('Product not found');

    return this.supabase.insert('group_order_items', {
      group_order_id: session.id,
      customer_name: dto.customer_name.trim(),
      product_id: dto.product_id,
      quantity: dto.quantity,
      size: dto.size,
      options: dto.options,
      price: product.selling_price,
      notes: dto.notes,
      subtotal: Number(product.selling_price) * dto.quantity,
    });
  }

  async removeMemberItem(itemId: string, orgId: string) {
    const client = this.supabase.getClient();
    const { data: item, error: lookupError } = await client
      .from('group_order_items')
      .select('id, group_order_id, group_orders!inner(organization_id)')
      .eq('id', itemId)
      .eq('group_orders.organization_id', orgId)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (!item) throw new NotFoundException('Group order item not found');

    const { error } = await client
      .from('group_order_items')
      .delete()
      .eq('id', itemId)
      .eq('group_order_id', item.group_order_id);
    if (error) throw error;
    return true;
  }

  async calculateSplitBill(id: string, orgId: string) {
    const session = await this.findById(id, orgId);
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