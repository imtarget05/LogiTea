import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class SuppliersService {
  constructor(private supabase: SupabaseService) {}

  async findAll(orgId: string) {
    return this.supabase.query('suppliers', {
      select: 'id, name, contact_info, created_at',
      eq: { organization_id: orgId },
    });
  }

  async findById(id: string, orgId: string) {
    const { data, error } = await this.supabase.getClient()
      .from('suppliers')
      .select('*')
      .eq('id', id)
      .eq('organization_id', orgId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundException('Supplier not found');
    return data;
  }

  async create(orgId: string, dto: any) {
    return this.supabase.insert('suppliers', { ...dto, organization_id: orgId });
  }

  async update(id: string, orgId: string, dto: any) {
    const { data, error } = await this.supabase.getClient()
      .from('suppliers')
      .update({ ...dto, organization_id: orgId })
      .eq('id', id)
      .eq('organization_id', orgId)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundException('Supplier not found');
    return data;
  }

  async remove(id: string, orgId: string) {
    const { error } = await this.supabase.getClient()
      .from('suppliers')
      .delete()
      .eq('id', id)
      .eq('organization_id', orgId);
    if (error) throw error;
    return true;
  }
}