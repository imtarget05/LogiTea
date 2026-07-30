import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class SuppliersService {
  constructor(private supabase: SupabaseService) {}

  async findAll() {
    return this.supabase.query('suppliers', { select: 'id, name, contact_info, created_at' });
  }

  async findById(id: string) {
    const { data, error } = await this.supabase.getClient()
      .from('suppliers').select('*').eq('id', id).single();
    if (error) throw error;
    return data;
  }

  async create(dto: any) { return this.supabase.insert('suppliers', dto); }
  async update(id: string, dto: any) { return this.supabase.update('suppliers', id, dto); }
  async remove(id: string) { return this.supabase.delete('suppliers', id); }
}