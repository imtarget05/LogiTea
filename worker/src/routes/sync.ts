import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';
import { uuid, now } from '../helpers';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// GET /api/sync/config
app.get('/config', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');

  let config = await db.prepare('SELECT * FROM sheet_sync_configs WHERE organization_id = ?').bind(orgId).first();
  
  if (!config) {
    // Create default config
    const defaultId = uuid();
    const ts = now();
    await db.prepare(
      `INSERT INTO sheet_sync_configs 
       (id, organization_id, sheet_id, sheet_name, sheet_url, sync_direction, sync_frequency, column_mapping, auto_create_products, auto_update_products, auto_delete_products, is_active, created_at, updated_at) 
       VALUES (?, ?, '', '', '', 'BIDIRECTIONAL', 'MANUAL', '{}', 1, 1, 0, 1, ?, ?)`
    ).bind(defaultId, orgId, ts, ts).run();

    config = await db.prepare('SELECT * FROM sheet_sync_configs WHERE organization_id = ?').bind(orgId).first();
  }

  // Parse column_mapping if string
  if (config && typeof (config as any).column_mapping === 'string') {
    try {
      (config as any).column_mapping = JSON.parse((config as any).column_mapping);
    } catch {}
  }

  return c.json({ data: config });
});

// PUT /api/sync/config
app.put('/config', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const body = await c.req.json();
  const ts = now();

  // Find if exists
  const config = await db.prepare('SELECT id FROM sheet_sync_configs WHERE organization_id = ?').bind(orgId).first();
  
  const mappingStr = typeof body.column_mapping === 'object' ? JSON.stringify(body.column_mapping) : body.column_mapping || '{}';

  if (!config) {
    await db.prepare(
      `INSERT INTO sheet_sync_configs 
       (id, organization_id, sheet_id, sheet_name, sheet_url, sync_direction, sync_frequency, column_mapping, auto_create_products, auto_update_products, auto_delete_products, is_active, created_at, updated_at) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    ).bind(
      uuid(), orgId, body.sheet_id || '', body.sheet_name || '', body.sheet_url || '',
      body.sync_direction || 'BIDIRECTIONAL', body.sync_frequency || 'MANUAL',
      mappingStr, body.auto_create_products ? 1 : 0, body.auto_update_products ? 1 : 0,
      body.auto_delete_products ? 1 : 0, ts, ts
    ).run();
  } else {
    await db.prepare(
      `UPDATE sheet_sync_configs SET 
       sheet_id = ?, sheet_name = ?, sheet_url = ?, sync_direction = ?, sync_frequency = ?,
       column_mapping = ?, auto_create_products = ?, auto_update_products = ?, auto_delete_products = ?,
       updated_at = ? WHERE organization_id = ?`
    ).bind(
      body.sheet_id || '', body.sheet_name || '', body.sheet_url || '',
      body.sync_direction || 'BIDIRECTIONAL', body.sync_frequency || 'MANUAL',
      mappingStr, body.auto_create_products ? 1 : 0, body.auto_update_products ? 1 : 0,
      body.auto_delete_products ? 1 : 0, ts, orgId
    ).run();
  }

  return c.json({ message: 'Sync configuration updated successfully' });
});

// POST /api/sync/push - Push data from Google Sheets to DB
app.post('/push', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const body = await c.req.json();
  const rows = body.rows || [];
  const warehouseId = body.warehouse_id;
  const ts = now();

  if (!warehouseId) {
    return c.json({ error: 'warehouse_id is required' }, 400);
  }

  const syncConfig = await db.prepare('SELECT * FROM sheet_sync_configs WHERE organization_id = ?').bind(orgId).first();
  const syncConfigId = syncConfig ? (syncConfig as any).id : null;

  let createdCount = 0;
  let updatedCount = 0;
  let errorCount = 0;
  const errors: any[] = [];

  // Fetch all existing categories & products for fast lookup
  const categories = await db.prepare('SELECT id, name FROM categories WHERE organization_id = ?').bind(orgId).all();
  const products = await db.prepare('SELECT id, sku FROM products WHERE organization_id = ?').bind(orgId).all();

  const categoryMap = new Map(categories.results.map((c: any) => [c.name.toLowerCase(), c.id]));
  const productMap = new Map(products.results.map((p: any) => [p.sku.toLowerCase(), p.id]));

  for (const row of rows) {
    try {
      const sku = row.sku?.trim();
      const name = row.name?.trim();
      if (!sku || !name) continue;

      let categoryId = null;
      if (row.category) {
        const catNameLower = row.category.trim().toLowerCase();
        if (categoryMap.has(catNameLower)) {
          categoryId = categoryMap.get(catNameLower);
        } else {
          // Auto create category
          const newCatId = uuid();
          await db.prepare(
            'INSERT INTO categories (id, organization_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
          ).bind(newCatId, orgId, row.category.trim(), ts, ts).run();
          categoryMap.set(catNameLower, newCatId);
          categoryId = newCatId;
        }
      }

      const costPrice = parseFloat(row.cost_price) || 0;
      const sellingPrice = parseFloat(row.selling_price) || 0;
      const minStockLevel = parseFloat(row.min_stock_level) || 0;
      const unit = row.unit || 'cái';

      let productId = productMap.get(sku.toLowerCase());
      if (productId) {
        // Update product
        await db.prepare(
          `UPDATE products SET 
           name = ?, category_id = ?, unit = ?, cost_price = ?, selling_price = ?, min_stock_level = ?, updated_at = ?
           WHERE id = ? AND organization_id = ?`
        ).bind(name, categoryId, unit, costPrice, sellingPrice, minStockLevel, ts, productId, orgId).run();
        updatedCount++;
      } else {
        // Create product
        productId = uuid();
        await db.prepare(
          `INSERT INTO products 
           (id, organization_id, category_id, sku, name, unit, cost_price, selling_price, min_stock_level, is_active, created_at, updated_at) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
        ).bind(productId, orgId, categoryId, sku, name, unit, costPrice, sellingPrice, minStockLevel, ts, ts).run();
        productMap.set(sku.toLowerCase(), productId);
        createdCount++;
      }

      // Sync/set warehouse inventory if quantity is provided
      if (row.quantity !== undefined) {
        const qty = parseFloat(row.quantity) || 0;
        
        // Find current stock on hand in the specified warehouse
        const inv = await db.prepare(
          'SELECT quantity_on_hand FROM inventory_summary WHERE organization_id = ? AND warehouse_id = ? AND product_id = ?'
        ).bind(orgId, warehouseId, productId).first();

        if (inv) {
          const currentQty = (inv as any).quantity_on_hand;
          const diff = qty - currentQty;
          if (diff !== 0) {
            const movementType = diff > 0 ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT';
            const movementId = uuid();
            
            // Record inventory movement
            await db.prepare(
              `INSERT INTO inventory_movements 
               (id, organization_id, warehouse_id, product_id, type, quantity, reference_number, notes, created_by, created_at)
               VALUES (?, ?, ?, ?, ?, ?, 'SHEETS-SYNC', 'Đồng bộ từ Google Sheets', 'SYSTEM', ?)`
            ).bind(movementId, orgId, warehouseId, productId, movementType, Math.abs(diff), ts).run();

            // Update inventory summary
            await db.prepare(
              `UPDATE inventory_summary SET 
               quantity_on_hand = ?, quantity_available = quantity_available + ?, updated_at = ?
               WHERE organization_id = ? AND warehouse_id = ? AND product_id = ?`
            ).bind(qty, diff, ts, orgId, warehouseId, productId).run();
          }
        } else {
          // Initialize inventory summary and insert a movement
          await db.prepare(
            `INSERT INTO inventory_summary 
             (id, organization_id, warehouse_id, product_id, quantity_on_hand, quantity_available, quantity_reserved, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`
          ).bind(uuid(), orgId, warehouseId, productId, qty, qty, ts, ts).run();

          if (qty > 0) {
            await db.prepare(
              `INSERT INTO inventory_movements 
               (id, organization_id, warehouse_id, product_id, type, quantity, reference_number, notes, created_by, created_at)
               VALUES (?, ?, ?, ?, 'ADJUSTMENT_IN', ?, 'SHEETS-SYNC', 'Đồng bộ từ Google Sheets', 'SYSTEM', ?)`
            ).bind(uuid(), orgId, warehouseId, productId, qty, ts).run();
          }
        }
      }
    } catch (err: any) {
      errorCount++;
      errors.push({ row, error: err.message });
    }
  }

  // Create sync log
  await db.prepare(
    `INSERT INTO sync_logs 
     (id, organization_id, sync_config_id, sync_type, status, total_records, created_records, updated_records, deleted_records, error_records, errors, started_at, completed_at, created_at)
     VALUES (?, ?, ?, 'PUSH', ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`
  ).bind(
    uuid(), orgId, syncConfigId, errorCount === 0 ? 'SUCCESS' : (createdCount > 0 || updatedCount > 0 ? 'PARTIAL' : 'FAILED'),
    rows.length, createdCount, updatedCount, errorCount, JSON.stringify(errors), ts, ts, ts
  ).run();

  return c.json({
    status: 'completed',
    created: createdCount,
    updated: updatedCount,
    errors: errorCount,
    error_details: errors
  });
});

// POST /api/sync/pull - Pull data to Google Sheets format
app.post('/pull', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const ts = now();

  const syncConfig = await db.prepare('SELECT * FROM sheet_sync_configs WHERE organization_id = ?').bind(orgId).first();
  const syncConfigId = syncConfig ? (syncConfig as any).id : null;

  // Retrieve products with category name and total stock quantity across all warehouses
  const rows = await db.prepare(
    `SELECT p.sku, p.name, c.name as category, p.unit, p.cost_price, p.selling_price, p.min_stock_level,
     COALESCE((SELECT SUM(quantity_on_hand) FROM inventory_summary WHERE product_id = p.id), 0) as quantity
     FROM products p LEFT JOIN categories c ON p.category_id = c.id
     WHERE p.organization_id = ? AND p.is_active = 1`
  ).bind(orgId).all();

  // Create sync log
  await db.prepare(
    `INSERT INTO sync_logs 
     (id, organization_id, sync_config_id, sync_type, status, total_records, created_records, updated_records, deleted_records, error_records, errors, started_at, completed_at, created_at)
     VALUES (?, ?, ?, 'PULL', 'SUCCESS', ?, 0, 0, 0, 0, '[]', ?, ?, ?)`
  ).bind(uuid(), orgId, syncConfigId, rows.results.length, ts, ts, ts).run();

  return c.json({ data: rows.results });
});

// GET /api/sync/logs
app.get('/logs', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const limit = parseInt(c.req.query('limit') || '50') || 50;

  const rows = await db.prepare(
    'SELECT * FROM sync_logs WHERE organization_id = ? ORDER BY created_at DESC LIMIT ?'
  ).bind(orgId, limit).all();

  // Parse errors json if needed
  const results = rows.results.map((r: any) => {
    if (typeof r.errors === 'string') {
      try {
        r.errors = JSON.parse(r.errors);
      } catch {}
    }
    return r;
  });

  return c.json({ data: results });
});

export default app;