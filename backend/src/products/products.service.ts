import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class ProductsService {
  constructor(private supabase: SupabaseService) {}

  async findAll() {
    return this.supabase.query('products', { select: '*, categories(name)' });
  }

  async findById(id: string) {
    const { data, error } = await this.supabase.getClient()
      .from('products').select('*, categories(name)').eq('id', id).single();
    if (error) throw error;
    return data;
  }

  async create(dto: any) { return this.supabase.insert('products', dto); }
  async update(id: string, dto: any) { return this.supabase.update('products', id, dto); }
  async remove(id: string) { return this.supabase.delete('products', id); }
}