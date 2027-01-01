import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

export interface CreateWarehouseDto {
  organization_id: string;
  name: string;
  code: string;
  address?: string;
  manager_id?: string;
  is_default?: boolean;
}

export interface UpdateWarehouseDto {
  name?: string;
  address?: string;
  manager_id?: string;
  is_default?: boolean;
  is_active?: boolean;
}

@Injectable()
export class WarehousesService {
  constructor(private supabase: SupabaseService) {}

  async create(orgId: string, dto: CreateWarehouseDto): Promise<any> {
    // Check if code already exists in org
    const { data: existing } = await this.supabase.getClient()
      .from('warehouses')
      .select('id')
      .eq('organization_id', orgId)
      .eq('code', dto.code)
      .maybeSingle();

    if (existing) {
      throw new ConflictException(`Warehouse code '${dto.code}' already exists`);
    }

    const warehouse = await this.supabase.insert('warehouses', {
      ...dto,
      organization_id: orgId,
    });
    if (!warehouse || warehouse.length === 0) {
      throw new Error('Failed to create warehouse');
    }
    return warehouse[0];
  }

  async findByOrganization(orgId: string): Promise<any[]> {
    const { data, error } = await this.supabase.getClient()
      .from('warehouses')
      .select(`
        *,
        manager:manager_id(full_name, email)
      `)
      .eq('organization_id', orgId)
      .order('is_default', { ascending: false })
      .order('name');

    if (error) throw error;
    return data || [];
  }

  async findById(id: string, orgId: string): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('warehouses')
      .select(`
        *,
        manager:manager_id(full_name, email)
      `)
      .eq('id', id)
      .eq('organization_id', orgId)
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundException('Warehouse not found');
    return data;
  }

  async update(id: string, orgId: string, dto: UpdateWarehouseDto): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('warehouses')
      .update(dto)
      .eq('id', id)
      .eq('organization_id', orgId)
      .select()
      .single();

    if (error) throw error;
    if (!data) throw new NotFoundException('Warehouse not found');
    return data;
  }

  async delete(id: string, orgId: string): Promise<void> {
    const { error } = await this.supabase.getClient()
      .from('warehouses')
      .delete()
      .eq('id', id)
      .eq('organization_id', orgId);

    if (error) throw error;
  }

  async getStats(warehouseId: string, orgId: string): Promise<any> {
    const { data: warehouse } = await this.supabase.getClient()
      .from('warehouses')
      .select('organization_id')
      .eq('id', warehouseId)
      .eq('organization_id', orgId)
      .single();

    if (!warehouse) throw new NotFoundException('Warehouse not found');

    // Count products in this warehouse (via stock_movements)
    const { count: totalProducts } = await this.supabase.getClient()
      .from('stock_movements')
      .select('*', { count: 'exact', head: true })
      .eq('warehouse_id', warehouseId)
      .eq('organization_id', orgId);

    // Get recent movements
    const { data: recentMovements } = await this.supabase.getClient()
      .from('stock_movements')
      .select(`
        *,
        product:products(name, sku),
        user:created_by(full_name)
      `)
      .eq('warehouse_id', warehouseId)
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false })
      .limit(10);

    return {
      total_movements: totalProducts || 0,
      recent_movements: recentMovements || [],
    };
  }
}