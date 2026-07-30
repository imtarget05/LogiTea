import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';
import { uuid, now, paginate } from '../helpers';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// GET /api/inventory/summary - Dashboard inventory overview
app.get('/summary', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');

  const totals = await db.prepare(`
    SELECT
      COUNT(*) as total_products,
      SUM(quantity_on_hand) as total_stock,
      SUM(cost_price * quantity_on_hand) as total_value,
      SUM(CASE WHEN quantity_on_hand <= min_stock_level AND min_stock_level > 0 THEN 1 ELSE 0 END) as low_stock_count,
      SUM(CASE WHEN quantity_on_hand = 0 THEN 1 ELSE 0 END) as out_of_stock_count
    FROM products WHERE organization_id = ? AND is_active = 1
  `).bind(orgId).first();

  return c.json({ data: totals });
});

// GET /api/inventory/low-stock
app.get('/low-stock', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const rows = await db.prepare(
    `SELECT p.*, c.name as category_name FROM products p
     LEFT JOIN categories c ON p.category_id = c.id
     WHERE p.organization_id = ? AND p.is_active = 1 AND p.min_stock_level > 0 AND p.quantity_on_hand <= p.min_stock_level
     ORDER BY (p.quantity_on_hand - p.min_stock_level) ASC LIMIT 50`
  ).bind(orgId).all();
  return c.json({ data: rows.results });
});

// GET /api/inventory/movements - Stock movement history
app.get('/movements', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const { limit, offset } = paginate(c);
  const productId = c.req.query('product_id');
  const movementType = c.req.query('type');

  let where = 'sm.organization_id = ?';
  const params: any[] = [orgId];

  if (productId) { where += ' AND sm.product_id = ?'; params.push(productId); }
  if (movementType) { where += ' AND sm.movement_type = ?'; params.push(movementType); }

  const rows = await db.prepare(
    `SELECT sm.*, p.name as product_name, p.sku as product_sku, u.full_name as created_by_name
     FROM stock_movements sm
     JOIN products p ON sm.product_id = p.id
     LEFT JOIN users u ON sm.created_by = u.id
     WHERE ${where} ORDER BY sm.created_at DESC LIMIT ? OFFSET ?`
  ).bind(...params, limit, offset).all();

  return c.json({ data: rows.results });
});

// POST /api/inventory/adjust - Manual stock adjustment
app.post('/adjust', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const user = c.get('user');
  const body = await c.req.json();

  const product = await db.prepare(
    'SELECT id, quantity_on_hand FROM products WHERE id = ? AND organization_id = ? AND is_active = 1'
  ).bind(body.product_id, orgId).first<any>();

  if (!product) return c.json({ error: 'Product not found' }, 404);

  const warehouse = await db.prepare(
    'SELECT id FROM warehouses WHERE organization_id = ? AND is_default = 1'
  ).bind(orgId).first<any>();

  if (!warehouse) return c.json({ error: 'No default warehouse' }, 400);

  const quantity = body.quantity || 0;
  const qtyBefore = product.quantity_on_hand;
  const qtyAfter = body.adjustment_type === 'SET'
    ? quantity
    : qtyBefore + quantity;
  const delta = qtyAfter - qtyBefore;

  const ts = now();
  const stmts: D1PreparedStatement[] = [];

  stmts.push(db.prepare(
    'UPDATE products SET quantity_on_hand = ?, quantity_available = quantity_available + ?, updated_at = ? WHERE id = ?'
  ).bind(qtyAfter, delta, ts, body.product_id));

  stmts.push(db.prepare(
    `INSERT INTO stock_movements (id, organization_id, warehouse_id, product_id, movement_type, quantity, quantity_before, quantity_after, notes, created_by, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`
  ).bind(uuid(), orgId, warehouse.id, body.product_id, 'ADJUSTMENT', delta, qtyBefore, qtyAfter, body.notes || 'Manual adjustment', user.id, ts));

  stmts.push(db.prepare(
    'INSERT INTO audit_logs (id, organization_id, user_id, action, entity_type, entity_id, old_values, new_values, created_at) VALUES (?,?,?,?,?,?,?,?,?)'
  ).bind(uuid(), orgId, user.id, 'STOCK_ADJUST', 'PRODUCT', body.product_id, JSON.stringify({ quantity: qtyBefore }), JSON.stringify({ quantity: qtyAfter }), ts));

  await db.batch(stmts);

  return c.json({ data: { product_id: body.product_id, quantity_before: qtyBefore, quantity_after: qtyAfter, delta }, message: 'Stock adjusted' });
});

// GET /api/inventory/batches - Stock batches with FEFO ordering
app.get('/batches', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const productId = c.req.query('product_id');

  let where = 'sb.organization_id = ? AND sb.remaining_quantity > 0';
  const params: any[] = [orgId];

  if (productId) { where += ' AND sb.product_id = ?'; params.push(productId); }

  const rows = await db.prepare(
    `SELECT sb.*, p.name as product_name, p.sku as product_sku, s.name as supplier_name
     FROM stock_batches sb
     JOIN products p ON sb.product_id = p.id
     LEFT JOIN suppliers s ON sb.supplier_id = s.id
     WHERE ${where}
     ORDER BY CASE WHEN sb.expiry_date IS NULL THEN 1 ELSE 0 END, sb.expiry_date ASC, sb.received_date ASC
     LIMIT 100`
  ).bind(...params).all();

  // Flag expiring-soon batches (within 30 days)
  const today = new Date();
  const thirtyDays = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

  const data = rows.results.map((batch: any) => ({
    ...batch,
    is_expiring_soon: batch.expiry_date && batch.expiry_date <= thirtyDays,
    is_expired: batch.expiry_date && batch.expiry_date <= today.toISOString(),
  }));

  return c.json({ data });
});

export default app;