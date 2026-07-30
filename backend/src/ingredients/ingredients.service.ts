import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class IngredientsService {
  constructor(private supabase: SupabaseService) {}

  async findAll() {
    return this.supabase.query('ingredients', { select: '*, suppliers(name)' });
  }

  async findById(id: string) {
    const { data, error } = await this.supabase.getClient()
      .from('ingredients').select('*, suppliers(name)').eq('id', id).single();
    if (error) throw error;
    return data;
  }

  async create(dto: any) { return this.supabase.insert('ingredients', dto); }
  async update(id: string, dto: any) { return this.supabase.update('ingredients', id, dto); }
  async remove(id: string) { return this.supabase.delete('ingredients', id); }

  async findBatches(ingredientId?: string) {
    const client = this.supabase.getClient()
      .from('ingredient_batches')
      .select('*, ingredients(name)')
      .order('expiry_date', { ascending: true });
    if (ingredientId) client.eq('ingredient_id', ingredientId);
    const { data, error } = await client;
    if (error) throw error;
    return data;
  }

  async createBatch(dto: any) { return this.supabase.insert('ingredient_batches', dto); }
  async updateBatch(id: string, dto: any) { return this.supabase.update('ingredient_batches', id, dto); }

  async findStockMovements() {
    return this.supabase.query('stock_movements', {
      select: '*, ingredients(name), users(full_name)',
    });
  }

  async createStockMovement(dto: any) { return this.supabase.insert('stock_movements', dto); }
}