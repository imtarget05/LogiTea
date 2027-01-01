import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class IngredientsService {
  constructor(private supabase: SupabaseService) {}

  async findAll(orgId: string) {
    return this.supabase.query('ingredients', {
      select: '*, suppliers(name)',
      eq: { organization_id: orgId },
    });
  }

  async findById(orgId: string, id: string) {
    const { data, error } = await this.supabase.getClient()
      .from('ingredients')
      .select('*, suppliers(name)')
      .eq('id', id)
      .eq('organization_id', orgId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundException('Ingredient not found');
    return data;
  }

  async create(orgId: string, dto: any) {
    return this.supabase.insert('ingredients', { ...dto, organization_id: orgId });
  }

  async update(orgId: string, id: string, dto: any) {
    const { data, error } = await this.supabase.getClient()
      .from('ingredients')
      .update({ ...dto, organization_id: orgId })
      .eq('id', id)
      .eq('organization_id', orgId)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundException('Ingredient not found');
    return data;
  }

  async remove(orgId: string, id: string) {
    const { error } = await this.supabase.getClient()
      .from('ingredients')
      .delete()
      .eq('id', id)
      .eq('organization_id', orgId);
    if (error) throw error;
  }

  async findBatches(orgId: string, ingredientId?: string) {
    const client = this.supabase.getClient()
      .from('ingredient_batches')
      .select('*, ingredients!inner(name, organization_id)')
      .eq('ingredients.organization_id', orgId)
      .order('expiry_date', { ascending: true });
    if (ingredientId) client.eq('ingredient_id', ingredientId);
    const { data, error } = await client;
    if (error) throw error;
    return data;
  }

  async createBatch(orgId: string, dto: any) {
    await this.findById(orgId, dto.ingredient_id);
    return this.supabase.insert('ingredient_batches', dto);
  }

  async updateBatch(orgId: string, id: string, dto: any) {
    const client = this.supabase.getClient();
    const { data: batch, error: lookupError } = await client
      .from('ingredient_batches')
      .select('id, ingredient_id, ingredients!inner(organization_id)')
      .eq('id', id)
      .eq('ingredients.organization_id', orgId)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (!batch) throw new NotFoundException('Ingredient batch not found');

    const { data, error } = await client
      .from('ingredient_batches')
      .update({ ...dto, ingredient_id: batch.ingredient_id })
      .eq('id', id)
      .eq('ingredient_id', batch.ingredient_id)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundException('Ingredient batch not found');
    return data;
  }

  async findStockMovements(orgId: string) {
    return this.supabase.query('stock_movements', {
      select: '*, ingredients(name), users(full_name)',
      eq: { organization_id: orgId },
    });
  }

  async createStockMovement(orgId: string, userId: string, dto: any) {
    await this.findById(orgId, dto.ingredient_id);
    return this.supabase.insert('stock_movements', {
      ...dto,
      organization_id: orgId,
      created_by: userId,
    });
  }
}