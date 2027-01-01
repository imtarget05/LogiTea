import { Injectable, BadRequestException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { SupabaseService } from '../supabase/supabase.service';
import { SheetRowDto, SyncSheetResponseDto, RowError } from './dto/sync-sheet.dto';
import {
  changedProductFields,
  MERGEABLE_PRODUCT_FIELDS,
  ProductSnapshot,
  threeWayMergeProduct,
} from './three-way-merge';

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    return `{${Object.keys(object).sort().map(key =>
      `${JSON.stringify(key)}:${stableJson(object[key])}`,
    ).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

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
  source_row_id?: string;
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
      conflicts: 0,
      errors: [],
    };

    const seenSkus = new Set<string>();
    const seenSourceRowIds = new Set<string>();

    for (let i = 0; i < rows.length; i++) {
      const row = this.mapRowToProduct(rows[i], config.column_mapping);
      row.source_row_id = row.source_row_id || rows[i]._sync_source_row_id || rows[i].source_row_id;
      const rowNumber = i + 2; // Excel row number (1-indexed + header)

      try {
        const error = this.validateRow(row, rowNumber, seenSkus);
        if (error) {
          result.errors.push(error);
          continue;
        }

        seenSkus.add(row.sku!.trim());
        const sourceRowId = String(
          row.source_row_id || `sku:${row.sku!.trim().toLowerCase()}`,
        ).trim();
        if (seenSourceRowIds.has(sourceRowId)) {
          result.conflicts++;
          result.errors.push({ row: rowNumber, reason: 'duplicate source_row_id in spreadsheet' });
          continue;
        }
        seenSourceRowIds.add(sourceRowId);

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
        };

        const admin = this.supabase.getAdminClient();
        const { data: syncState, error: stateError } = await admin
          .from('spreadsheet_sync_state')
          .select('product_id, base_version, base_snapshot, tombstoned_at')
          .eq('organization_id', orgId)
          .eq('source_row_id', sourceRowId)
          .maybeSingle();
        if (stateError) throw stateError;

        const existing = syncState?.product_id
          ? await this.findProductById(orgId, syncState.product_id)
          : await this.findProductBySku(orgId, row.sku!.trim());

        if (syncState?.tombstoned_at) {
          if (!isDeleted) {
            await this.recordSyncConflict(
              admin, orgId, sourceRowId, existing?.id, syncState.base_snapshot,
              existing ? this.productSnapshot(existing) : {},
              { ...payload, ...this.spreadsheetSnapshot(row, payload, isDeleted) },
              ['__tombstone__'],
            );
            result.conflicts++;
            result.errors.push({ row: rowNumber, reason: 'tombstoned row requires explicit restoration' });
          }
          continue;
        }

        if (!existing) {
          if (isDeleted && config.auto_delete_products) {
            await this.saveSyncState(admin, orgId, sourceRowId, null, 0, {}, new Date().toISOString());
            continue;
          }
          if (isDeleted || !config.auto_create_products) continue;

          const created = await this.supabase.insert('products', {
            ...payload,
            last_synced_at: new Date().toISOString(),
          });
          const product = created?.[0];
          if (!product) throw new Error('Product insert returned no row');
          if (payload.quantity_on_hand > 0) {
            await this.createInitialStockMovement(
              orgId,
              warehouseId,
              product.id,
              payload.quantity_on_hand,
            );
          }
          await this.saveSyncState(
            admin,
            orgId,
            sourceRowId,
            product.id,
            Number(product.sync_version || 1),
            this.productSnapshot(product),
            null,
          );
          result.created++;
          continue;
        }

        if ((isDeleted && !config.auto_delete_products) || (!isDeleted && !config.auto_update_products)) {
          continue;
        }

        const currentSnapshot = this.productSnapshot(existing);
        const baseSnapshot = syncState?.base_snapshot || currentSnapshot;
        if (!syncState) {
          await this.saveSyncState(
            admin,
            orgId,
            sourceRowId,
            existing.id,
            Number(existing.sync_version || 1),
            currentSnapshot,
            null,
          );
        }

        const incomingSnapshot = this.spreadsheetSnapshot(row, payload, isDeleted);
        if (
          isDeleted &&
          changedProductFields(baseSnapshot, currentSnapshot).length > 0
        ) {
          await this.recordSyncConflict(
            admin, orgId, sourceRowId, existing.id, baseSnapshot,
            currentSnapshot, incomingSnapshot, ['__tombstone__'],
          );
          result.conflicts++;
          result.errors.push({ row: rowNumber, reason: 'delete conflicts with newer database changes' });
          continue;
        }
        const merge = threeWayMergeProduct(baseSnapshot, currentSnapshot, incomingSnapshot);
        if (merge.conflicts.length > 0) {
          await this.recordSyncConflict(
            admin, orgId, sourceRowId, existing.id, baseSnapshot,
            currentSnapshot, incomingSnapshot, merge.conflicts,
          );
          result.conflicts++;
          result.errors.push({
            row: rowNumber,
            reason: `concurrent edit conflict: ${merge.conflicts.join(', ')}`,
          });
          continue;
        }
        if (merge.changedFields.length === 0) {
          if (
            !syncState ||
            Number(syncState.base_version) !== Number(existing.sync_version) ||
            stableJson(baseSnapshot) !== stableJson(currentSnapshot)
          ) {
            await this.saveSyncState(
              admin,
              orgId,
              sourceRowId,
              existing.id,
              Number(existing.sync_version || 1),
              currentSnapshot,
              null,
            );
          }
          continue;
        }

        const expectedVersion = Number(existing.sync_version);
        if (!Number.isSafeInteger(expectedVersion)) {
          throw new Error('Product sync_version is missing; apply the spreadsheet sync migration');
        }
        const changes = Object.fromEntries(
          merge.changedFields.map(field => [field, merge.merged[field]]),
        );
        const { data: updated, error: updateError } = await this.supabase.getClient()
          .from('products')
          .update({ ...changes, last_synced_at: new Date().toISOString() })
          .eq('id', existing.id)
          .eq('organization_id', orgId)
          .eq('sync_version', expectedVersion)
          .select('*')
          .maybeSingle();
        if (updateError) throw updateError;
        if (!updated) {
          await this.recordSyncConflict(
            admin, orgId, sourceRowId, existing.id, baseSnapshot,
            currentSnapshot, incomingSnapshot, ['__version__'],
          );
          result.conflicts++;
          result.errors.push({ row: rowNumber, reason: 'product changed during sync; conflict queued' });
          continue;
        }

        await this.saveSyncState(
          admin,
          orgId,
          sourceRowId,
          updated.id,
          Number(updated.sync_version),
          this.productSnapshot(updated),
          isDeleted ? new Date().toISOString() : null,
        );
        if (isDeleted) result.deleted++;
        else result.updated++;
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

    const admin = this.supabase.getAdminClient();
    const { data: states, error: stateError } = await admin
      .from('spreadsheet_sync_state')
      .select('product_id, source_row_id')
      .eq('organization_id', orgId);
    if (stateError) throw stateError;
    const stateByProduct = new Map<string, string>(
      (states || []).filter(state => state.product_id)
        .map(state => [state.product_id, state.source_row_id]),
    );
    const missingStates = (products || [])
      .filter(product => !stateByProduct.has(product.id))
      .map(product => {
        const sourceRowId = `sku:${String(product.sku).toLowerCase()}`;
        stateByProduct.set(product.id, sourceRowId);
        return {
          organization_id: orgId,
          source_row_id: sourceRowId,
          product_id: product.id,
          base_version: Number(product.sync_version || 1),
          base_snapshot: this.productSnapshot(product),
          tombstoned_at: null,
        };
      });
    if (missingStates.length > 0) {
      const { error: seedError } = await admin.from('spreadsheet_sync_state')
        .upsert(missingStates, {
          onConflict: 'organization_id,source_row_id',
          ignoreDuplicates: true,
        });
      if (seedError) throw seedError;
    }

    // Map products to sheet rows based on column mapping
    return products.map(product => {
      const row: Record<string, any> = {};
      const sourceRowId = stateByProduct.get(product.id) || `sku:${String(product.sku).toLowerCase()}`;
      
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
          case 'source_row_id':
            row[colKey] = sourceRowId;
            break;
          case 'base_version':
            row[colKey] = product.sync_version;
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

      row._sync_source_row_id = sourceRowId;
      row._sync_base_version = product.sync_version;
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
  async updateSyncConfig(orgId: string, config: Partial<SyncConfig>): Promise<any> {
    const existing = await this.getSyncConfig(orgId);

    if (existing) {
      const { data, error } = await this.supabase.getClient()
        .from('sheet_sync_configs')
        .update({ ...config, organization_id: orgId })
        .eq('id', existing.id)
        .eq('organization_id', orgId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } else {
      const { data, error } = await this.supabase.getClient()
        .from('sheet_sync_configs')
        .insert({
          ...config,
          organization_id: orgId,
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

  private spreadsheetSnapshot(
    row: InventorySheetRow,
    payload: Record<string, any>,
    isDeleted: boolean,
  ): ProductSnapshot {
    const snapshot: ProductSnapshot = {};
    if (row.name !== undefined) snapshot.name = payload.name;
    if (row.category !== undefined) snapshot.category_id = payload.category_id;
    if (row.unit !== undefined) snapshot.unit = payload.unit;
    if (row.cost_price !== undefined) snapshot.cost_price = payload.cost_price;
    if (row.selling_price !== undefined) snapshot.selling_price = payload.selling_price;
    if (row.min_stock !== undefined) snapshot.min_stock_level = payload.min_stock_level;
    if (row.barcode !== undefined) snapshot.barcode = payload.barcode;
    if (row.brand !== undefined) snapshot.brand = payload.brand;
    if (row.quantity !== undefined) snapshot.quantity_on_hand = payload.quantity_on_hand;
    if (isDeleted) snapshot.is_active = false;
    else if (row.status !== undefined) snapshot.is_active = true;
    return snapshot;
  }

  private productSnapshot(product: Record<string, any>): ProductSnapshot {
    return Object.fromEntries(
      MERGEABLE_PRODUCT_FIELDS.map(field => [field, product[field]]),
    ) as ProductSnapshot;
  }

  private async findProductById(orgId: string, id: string): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('products')
      .select('*')
      .eq('organization_id', orgId)
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  private async saveSyncState(
    admin: any,
    organizationId: string,
    sourceRowId: string,
    productId: string | null,
    baseVersion: number,
    baseSnapshot: ProductSnapshot,
    tombstonedAt: string | null,
  ): Promise<void> {
    const { error } = await admin.from('spreadsheet_sync_state').upsert({
      organization_id: organizationId,
      source_row_id: sourceRowId,
      product_id: productId,
      base_version: baseVersion,
      base_snapshot: baseSnapshot,
      tombstoned_at: tombstonedAt,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'organization_id,source_row_id' });
    if (error) throw error;
  }

  private async recordSyncConflict(
    admin: any,
    organizationId: string,
    sourceRowId: string,
    productId: string | undefined,
    baseSnapshot: ProductSnapshot,
    databaseSnapshot: ProductSnapshot,
    spreadsheetSnapshot: ProductSnapshot,
    conflictingFields: string[],
  ): Promise<void> {
    const fields = [...conflictingFields].sort();
    const conflictHash = createHash('sha256').update(stableJson({
      organizationId,
      sourceRowId,
      baseSnapshot,
      databaseSnapshot,
      spreadsheetSnapshot,
      fields,
    })).digest('hex');
    const { error } = await admin.from('spreadsheet_sync_conflicts').upsert({
      organization_id: organizationId,
      source_row_id: sourceRowId,
      product_id: productId || null,
      base_snapshot: baseSnapshot,
      database_snapshot: databaseSnapshot,
      spreadsheet_snapshot: spreadsheetSnapshot,
      conflicting_fields: fields,
      conflict_hash: conflictHash,
    }, { onConflict: 'conflict_hash', ignoreDuplicates: true });
    if (error) throw error;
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