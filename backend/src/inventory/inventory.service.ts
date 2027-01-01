import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

export interface StockMovementDto {
  warehouse_id: string;
  product_id: string;
  variant_id?: string;
  movement_type: 'IN' | 'OUT' | 'TRANSFER' | 'ADJUSTMENT' | 'RETURN';
  quantity: number;
  cost_per_unit?: number;
  reference_type?: string;
  reference_id?: string;
  reference_number?: string;
  notes?: string;
}

export interface StockTransferDto {
  from_warehouse_id: string;
  to_warehouse_id: string;
  product_id: string;
  variant_id?: string;
  quantity: number;
  notes?: string;
}

export interface StockAdjustmentDto {
  warehouse_id: string;
  product_id: string;
  variant_id?: string;
  new_quantity: number;
  reason?: string;
}

@Injectable()
export class InventoryService {
  constructor(private supabase: SupabaseService) {}

  /**
   * Create stock movement (IN/OUT)
   */
  async createMovement(orgId: string, dto: StockMovementDto, userId: string): Promise<any> {
    // Get current product
    const product = await this.getProduct(orgId, dto.product_id);
    if (!product) throw new NotFoundException('Product not found');

    // Get warehouse
    const warehouse = await this.getWarehouse(orgId, dto.warehouse_id);
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    const quantityBefore = product.quantity_on_hand;
    let quantityAfter: number;

    // Calculate new quantity
    switch (dto.movement_type) {
      case 'IN':
      case 'RETURN':
        quantityAfter = quantityBefore + dto.quantity;
        break;
      case 'OUT':
        if (quantityBefore < dto.quantity) {
          throw new BadRequestException('Insufficient stock');
        }
        quantityAfter = quantityBefore - dto.quantity;
        break;
      case 'ADJUSTMENT':
        quantityAfter = dto.quantity;
        break;
      default:
        throw new BadRequestException('Invalid movement type');
    }

    // Create movement record
    const movement = await this.supabase.insert('stock_movements', {
      organization_id: orgId,
      warehouse_id: dto.warehouse_id,
      product_id: dto.product_id,
      variant_id: dto.variant_id,
      movement_type: dto.movement_type,
      quantity: dto.quantity,
      cost_per_unit: dto.cost_per_unit || product.cost_price,
      total_cost: (dto.cost_per_unit || product.cost_price) * dto.quantity,
      reference_type: dto.reference_type,
      reference_id: dto.reference_id,
      reference_number: dto.reference_number,
      quantity_before: quantityBefore,
      quantity_after: quantityAfter,
      notes: dto.notes,
      created_by: userId,
    });

    // Update product quantity
    await this.supabase.update('products', dto.product_id, {
      quantity_on_hand: quantityAfter,
      quantity_available: quantityAfter - (product.quantity_reserved || 0),
    });

    return movement?.[0];
  }

  /**
   * Transfer stock between warehouses
   */
  async transfer(orgId: string, dto: StockTransferDto, userId: string): Promise<any> {
    if (dto.from_warehouse_id === dto.to_warehouse_id) {
      throw new BadRequestException('Cannot transfer to the same warehouse');
    }

    const product = await this.getProduct(orgId, dto.product_id);
    if (!product) throw new NotFoundException('Product not found');

    if (product.quantity_on_hand < dto.quantity) {
      throw new BadRequestException('Insufficient stock in source warehouse');
    }

    // Create OUT movement from source
    const outMovement = await this.createMovement(orgId, {
      warehouse_id: dto.from_warehouse_id,
      product_id: dto.product_id,
      variant_id: dto.variant_id,
      movement_type: 'OUT',
      quantity: dto.quantity,
      reference_type: 'TRANSFER',
      notes: `Transfer to warehouse ${dto.to_warehouse_id}`,
    }, userId);

    // Create IN movement to destination
    const inMovement = await this.createMovement(orgId, {
      warehouse_id: dto.to_warehouse_id,
      product_id: dto.product_id,
      variant_id: dto.variant_id,
      movement_type: 'IN',
      quantity: dto.quantity,
      reference_type: 'TRANSFER',
      notes: `Transfer from warehouse ${dto.from_warehouse_id}`,
    }, userId);

    return { out_movement: outMovement, in_movement: inMovement };
  }

  /**
   * Adjust stock quantity
   */
  async adjust(orgId: string, dto: StockAdjustmentDto, userId: string): Promise<any> {
    if (!Number.isFinite(dto.new_quantity) || dto.new_quantity < 0) {
      throw new BadRequestException('new_quantity must be a finite non-negative number');
    }
    if (dto.variant_id) {
      throw new BadRequestException('Variant-specific adjustments are not supported by the stock ledger');
    }

    const product = await this.getProduct(orgId, dto.product_id);
    if (!product) throw new NotFoundException('Product not found');
    const warehouse = await this.getWarehouse(orgId, dto.warehouse_id);
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    const { data, error } = await this.supabase.getAdminClient().rpc('adjust_inventory_stock', {
      p_organization_id: orgId,
      p_warehouse_id: dto.warehouse_id,
      p_product_id: dto.product_id,
      p_user_id: userId,
      p_expected_quantity: product.quantity_on_hand,
      p_new_quantity: dto.new_quantity,
      p_reason: dto.reason || 'Stock adjustment',
    });
    if (error?.code === '40001') {
      throw new ConflictException('Stock changed concurrently; reload before applying the adjustment');
    }
    if (error?.code === 'P0002') {
      throw new NotFoundException('Product, warehouse, or user not found in this organization');
    }
    if (error) throw error;
    return Array.isArray(data) ? data[0] || null : data;
  }

  /**
   * Get stock movements with filters
   */
  async getMovements(
    orgId: string,
    filters: {
      warehouse_id?: string;
      product_id?: string;
      movement_type?: string;
      start_date?: string;
      end_date?: string;
      limit?: number;
      offset?: number;
    }
  ): Promise<any[]> {
    let query = this.supabase.getClient()
      .from('stock_movements')
      .select(`
        *,
        product:products(name, sku, unit),
        warehouse:warehouses(name, code),
        user:created_by(full_name)
      `)
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false });

    if (filters.warehouse_id) {
      query = query.eq('warehouse_id', filters.warehouse_id);
    }
    if (filters.product_id) {
      query = query.eq('product_id', filters.product_id);
    }
    if (filters.movement_type) {
      query = query.eq('movement_type', filters.movement_type);
    }
    if (filters.start_date) {
      query = query.gte('created_at', filters.start_date);
    }
    if (filters.end_date) {
      query = query.lte('created_at', filters.end_date);
    }

    const limit = filters.limit || 50;
    const offset = filters.offset || 0;
    query = query.range(offset, offset + limit - 1);

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  /**
   * Get product stock by warehouse
   */
  async getProductStock(orgId: string, productId: string): Promise<any[]> {
    const { data, error } = await this.supabase.getClient()
      .from('stock_movements')
      .select(`
        warehouse_id,
        warehouses(name, code),
        quantity_before,
        quantity_after,
        movement_type,
        created_at
      `)
      .eq('organization_id', orgId)
      .eq('product_id', productId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Get low stock products
   */
  async getLowStockProducts(orgId: string): Promise<any[]> {
    const { data, error } = await this.supabase.getClient()
      .from('products')
      .select(`
        *,
        category:category_id(name)
      `)
      .eq('organization_id', orgId)
      .eq('is_active', true)
      .eq('is_tracked', true)
      .lte('quantity_available', this.supabase.getClient()
        .from('products')
        .select('min_stock_level')
      )
      .order('quantity_available', { ascending: true });

    if (error) throw error;
    return data || [];
  }

  /**
   * Get inventory summary
   */
  async getSummary(orgId: string): Promise<any> {
    // Total products
    const { count: totalProducts } = await this.supabase.getClient()
      .from('products')
      .select('*', { count: 'exact', head: true })
      .eq('organization_id', orgId)
      .eq('is_active', true);

    // Total stock value
    const { data: products } = await this.supabase.getClient()
      .from('products')
      .select('quantity_on_hand, cost_price, selling_price, min_stock_level')
      .eq('organization_id', orgId)
      .eq('is_active', true);

    let totalCostValue = 0;
    let totalSellingValue = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    for (const p of products || []) {
      totalCostValue += (p.quantity_on_hand || 0) * (p.cost_price || 0);
      totalSellingValue += (p.quantity_on_hand || 0) * (p.selling_price || 0);
      
      if (p.quantity_on_hand <= 0) {
        outOfStockCount++;
      } else if (p.quantity_on_hand <= (p.min_stock_level || 0)) {
        lowStockCount++;
      }
    }

    // Recent movements
    const { data: recentMovements } = await this.supabase.getClient()
      .from('stock_movements')
      .select(`
        *,
        product:products(name, sku)
      `)
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false })
      .limit(10);

    return {
      total_products: totalProducts || 0,
      total_cost_value: totalCostValue,
      total_selling_value: totalSellingValue,
      low_stock_count: lowStockCount,
      out_of_stock_count: outOfStockCount,
      recent_movements: recentMovements || [],
    };
  }

  /**
   * Get stock batches (for FEFO/expiry tracking)
   */
  async getBatches(orgId: string, productId?: string): Promise<any[]> {
    let query = this.supabase.getClient()
      .from('stock_batches')
      .select(`
        *,
        product:products(name, sku),
        supplier:suppliers(name),
        warehouse:warehouses(name)
      `)
      .eq('organization_id', orgId)
      .gt('remaining_quantity', 0)
      .order('expiry_date', { ascending: true });

    if (productId) {
      query = query.eq('product_id', productId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  private async getProduct(orgId: string, productId: string): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('products')
      .select('*')
      .eq('organization_id', orgId)
      .eq('id', productId)
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  private async getWarehouse(orgId: string, warehouseId: string): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('warehouses')
      .select('*')
      .eq('organization_id', orgId)
      .eq('id', warehouseId)
      .maybeSingle();

    if (error) throw error;
    return data;
  }
}