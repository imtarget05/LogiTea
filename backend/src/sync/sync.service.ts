import { Injectable, BadRequestException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { SheetRowDto, SyncSheetResponseDto, RowError } from './dto/sync-sheet.dto';

export interface InventorySheetRow {
  sku?: string;
  name?: string;
  category?: string;
  unit?: string;
  cost_price?: number;
  selling_price?: number;
  quantity?: number;
  min_stock?: number;
  barcode?: string;
  brand?: string;
  status?: string;
  [key: string]: any;
}

export interface SyncConfig {
  column_mapping: Record<string, string>;
  auto_create_products: boolean;
  auto_update_products: boolean;
  auto_delete_products: boolean;
}

@Injectable()
export class SyncService {
  constructor(private supabase: SupabaseService) {}

  /**
   * Sync products from Google Sheets (Push from Sheet to InvenTrack)
   */
  async syncFromSheet(
    orgId: string,
    warehouseId: string,
    rows: InventorySheetRow[],
    config: SyncConfig
  ): Promise<SyncSheetResponseDto> {
    const result: SyncSheetResponseDto = {
      success: true,
      total: rows.length,
      created: 0,
      updated: 0,
      deleted: 0,
      errors: [],
    };

    const seenSkus = new Set<string>();

    for (let i = 0; i < rows.length; i++) {
      const row = this.mapRowToProduct(rows[i], config.column_mapping);
      const rowNumber = i + 2; // Excel row number (1-indexed + header)

      try {
        const error = this.validateRow(row, rowNumber, seenSkus);
        if (error) {
          result.errors.push(error);
          continue;
        }

        seenSkus.add(row.sku!.trim());

        const isDeleted = row.status?.toLowerCase() === 'delete' || 
                          row.status?.toLowerCase() === 'inactive';

        // Find or create category
        let categoryId: string | null = null;
        if (row.category) {
          categoryId = await this.findOrCreateCategory(orgId, row.category.trim());
        }

        // Build product payload
        const payload: any = {
          organization_id: orgId,
          sku: row.sku!.trim(),
          name: row.name!.trim(),
          category_id: categoryId,
          unit: row.unit || 'PCS',
          cost_price: row.cost_price || 0,
          selling_price: row.selling_price || 0,
          quantity_on_hand: row.quantity || 0,
          quantity_available: row.quantity || 0,
          min_stock_level: row.min_stock || 0,
          barcode: row.barcode || null,
          brand: row.brand || null,
          is_active: !isDeleted,
          last_synced_at: new Date().toISOString(),
        };

        // Find existing product
        const existing = await this.findProductBySku(orgId, row.sku!.trim());

        if (isDeleted && existing) {
          if (config.auto_delete_products) {
            await this.supabase.update('products', existing.id, { 
              is_active: false,
              last_synced_at: new Date().toISOString(),
            });
            result.deleted++;
          }
        } else if (existing) {
          if (config.auto_update_products) {
            const changed = this.getChangedFields(existing, payload);
            if (Object.keys(changed).length > 0) {
              await this.supabase.update('products', existing.id, {
                ...changed,
                last_synced_at: new Date().toISOString(),
              });
              result.updated++;
            }
          }
        } else {
          if (config.auto_create_products) {
            const created = await this.supabase.insert('products', payload);
            result.created++;

            // Create initial stock movement
            if (created && created[0] && payload.quantity_on_hand > 0) {
              await this.createInitialStockMovement(
                orgId,
                warehouseId,
                created[0].id,
                payload.quantity_on_hand
              );
            }
          }
        }
      } catch (err: any) {
        result.errors.push({ row: rowNumber, reason: err.message || 'Unknown error' });
      }
    }

    if (result.errors.length > 0) {
      result.success = false;
    }

    // Log sync
    await this.logSync(orgId, 'PUSH', result);

    return result;
  }

  /**
   * Sync products to Google Sheets (Pull from InvenTrack to Sheet)
   */
  async syncToSheet(orgId: string, config: SyncConfig): Promise<any[]> {
    const { data: products, error } = await this.supabase.getClient()
      .from('products')
      .select(`
        *,
        category:category_id(name)
      `)
      .eq('organization_id', orgId)
      .eq('is_active', true)
      .order('sku');

    if (error) throw error;

    // Map products to sheet rows based on column mapping
    return products.map(product => {
      const row: Record<string, any> = {};
      
      for (const [field, column] of Object.entries(config.column_mapping)) {
        const colKey = typeof column === 'string' ? column : String(column);
        switch (field) {
          case 'sku':
            row[colKey] = product.sku;
            break;
          case 'name':
            row[colKey] = product.name;
            break;
          case 'category':
            row[colKey] = product.category?.name || '';
            break;
          case 'unit':
            row[colKey] = product.unit;
            break;
          case 'cost_price':
            row[colKey] = product.cost_price;
            break;
          case 'selling_price':
            row[colKey] = product.selling_price;
            break;
          case 'quantity':
            row[colKey] = product.quantity_on_hand;
            break;
          case 'min_stock':
            row[colKey] = product.min_stock_level;
            break;
          case 'barcode':
            row[colKey] = product.barcode;
            break;
          case 'brand':
            row[colKey] = product.brand;
            break;
          default:
            row[colKey] = product[field] || '';
        }
      }
      
      return row;
    });
  }

  /**
   * Get sync configuration for organization
   */
  async getSyncConfig(orgId: string): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('sheet_sync_configs')
      .select('*')
      .eq('organization_id', orgId)
      .eq('is_active', true)
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  /**
   * Update sync configuration
   */
  async updateSyncConfig(orgId: string, config: Partial<any>): Promise<any> {
    const existing = await this.getSyncConfig(orgId);

    if (existing) {
      const { data, error } = await this.supabase.getClient()
        .from('sheet_sync_configs')
        .update(config)
        .eq('id', existing.id)
        .select()
        .single();

      if (error) throw error;
      return data;
    } else {
      const { data, error } = await this.supabase.getClient()
        .from('sheet_sync_configs')
        .insert({
          organization_id: orgId,
          ...config,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    }
  }

  /**
   * Get sync logs for organization
   */
  async getSyncLogs(orgId: string, limit: number = 50): Promise<any[]> {
    const { data, error } = await this.supabase.getClient()
      .from('sync_logs')
      .select('*')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return data || [];
  }

  /**
   * Map row data to product fields based on column mapping
   */
  private mapRowToProduct(row: InventorySheetRow, mapping: Record<string, string>): InventorySheetRow {
    const mapped: InventorySheetRow = {};
    
    // Reverse mapping: column -> field
    const reverseMapping: Record<string, string> = {};
    for (const [field, column] of Object.entries(mapping)) {
      const colKey = typeof column === 'string' ? column.toUpperCase() : String(column).toUpperCase();
      reverseMapping[colKey] = field;
    }

    // Map each column in the row
    for (const [key, value] of Object.entries(row)) {
      const normalizedKey = key.toUpperCase();
      const field = reverseMapping[normalizedKey];
      if (field) {
        mapped[field] = value;
      } else {
        // Try direct mapping
        mapped[key.toLowerCase()] = value;
      }
    }

    return mapped;
  }

  private validateRow(row: InventorySheetRow, rowNumber: number, seenSkus: Set<string>): RowError | null {
    if (!row.sku || !row.sku.trim()) {
      return { row: rowNumber, reason: 'SKU không được để trống' };
    }

    if (!row.name || !row.name.trim()) {
      return { row: rowNumber, reason: 'Tên sản phẩm không được để trống' };
    }

    if (seenSkus.has(row.sku.trim())) {
      return { row: rowNumber, reason: `SKU '${row.sku.trim()}' bị trùng trong Sheet` };
    }

    if (row.cost_price != null && (isNaN(Number(row.cost_price)) || Number(row.cost_price) < 0)) {
      return { row: rowNumber, reason: 'Giá vốn không hợp lệ' };
    }

    if (row.selling_price != null && (isNaN(Number(row.selling_price)) || Number(row.selling_price) < 0)) {
      return { row: rowNumber, reason: 'Giá bán không hợp lệ' };
    }

    if (row.quantity != null && (isNaN(Number(row.quantity)) || Number(row.quantity) < 0)) {
      return { row: rowNumber, reason: 'Số lượng không hợp lệ' };
    }

    return null;
  }

  private async findProductBySku(orgId: string, sku: string): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('products')
      .select('*')
      .eq('organization_id', orgId)
      .eq('sku', sku)
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  private async findOrCreateCategory(orgId: string, name: string): Promise<string> {
    const { data: existing, error: findError } = await this.supabase.getClient()
      .from('categories')
      .select('id')
      .eq('organization_id', orgId)
      .eq('name', name)
      .maybeSingle();

    if (findError) throw findError;
    if (existing) return existing.id;

    const created = await this.supabase.insert('categories', {
      organization_id: orgId,
      name,
    });
    return created?.[0]?.id;
  }

  private getChangedFields(existing: any, payload: any): Record<string, any> {
    const changed: Record<string, any> = {};
    const fields = ['name', 'category_id', 'unit', 'cost_price', 'selling_price', 
                    'quantity_on_hand', 'min_stock_level', 'barcode', 'brand', 'is_active'];

    for (const field of fields) {
      const existingVal = existing[field];
      const payloadVal = payload[field];
      
      if (String(existingVal ?? '') !== String(payloadVal ?? '')) {
        changed[field] = payloadVal;
      }
    }

    return changed;
  }

  private async createInitialStockMovement(
    orgId: string,
    warehouseId: string,
    productId: string,
    quantity: number
  ): Promise<void> {
    await this.supabase.insert('stock_movements', {
      organization_id: orgId,
      warehouse_id: warehouseId,
      product_id: productId,
      movement_type: 'IN',
      quantity: quantity,
      quantity_before: 0,
      quantity_after: quantity,
      reference_type: 'INITIAL_SYNC',
      notes: 'Initial stock from Google Sheets sync',
    });
  }

  private async logSync(orgId: string, syncType: string, result: SyncSheetResponseDto): Promise<void> {
    try {
      await this.supabase.insert('sync_logs', {
        organization_id: orgId,
        sync_type: syncType,
        status: result.success ? 'SUCCESS' : 'PARTIAL',
        total_records: result.total,
        created_records: result.created,
        updated_records: result.updated,
        deleted_records: result.deleted,
        error_records: result.errors.length,
        errors: result.errors,
        started_at: new Date(Date.now() - 1000).toISOString(),
        completed_at: new Date().toISOString(),
      });
    } catch {
      // Log failure should not break sync
    }
  }
}