import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';
import { uuid, now, paginate } from '../helpers';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// GET /api/products
app.get('/', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const { limit, offset } = paginate(c);
  const search = c.req.query('search');
  const categoryId = c.req.query('category_id');

  let where = 'p.organization_id = ?1 AND p.is_active = 1';
  const params: any[] = [orgId];
  let idx = 2;

  if (search) {
    where += ` AND (p.name LIKE ?${idx} OR p.sku LIKE ?${idx})`;
    params.push(`%${search}%`);
    idx++;
  }
  if (categoryId) {
    where += ` AND p.category_id = ?${idx}`;
    params.push(categoryId);
    idx++;
  }

  const countResult = await db.prepare(`SELECT COUNT(*) as total FROM products p WHERE ${where}`).bind(...params).first<{ total: number }>();
  const rows = await db.prepare(
    `SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE ${where} ORDER BY p.name LIMIT ?${idx} OFFSET ?${idx + 1}`
  ).bind(...params, limit, offset).all();

  return c.json({ data: rows.results, total: countResult?.total || 0, limit, offset });
});

// GET /api/products/:id
app.get('/:id', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const id = c.req.param('id');
  const row = await db.prepare('SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ? AND p.organization_id = ?').bind(id, orgId).first();
  if (!row) return c.json({ error: 'Product not found' }, 404);
  return c.json({ data: row });
});

// POST /api/products
app.post('/', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const body = await c.req.json();
  const id = uuid();
  const ts = now();

  await db.prepare(
    `INSERT INTO products (id, organization_id, category_id, sku, barcode, name, short_name, description, image_url, unit, cost_price, selling_price, wholesale_price, min_price, quantity_on_hand, min_stock_level, max_stock_level, reorder_point, brand, origin, is_active, is_tracked, created_at, updated_at, quantity_available)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?)`
  ).bind(
    id, orgId, body.category_id || null, body.sku, body.barcode || null,
    body.name, body.short_name || null, body.description || null, body.image_url || null,
    body.unit || 'PCS', body.cost_price || 0, body.selling_price || 0,
    body.wholesale_price || null, body.min_price || null,
    body.quantity_on_hand || 0, body.min_stock_level || 0,
    body.max_stock_level || null, body.reorder_point || null,
    body.brand || null, body.origin || null, ts, ts,
    (body.quantity_on_hand || 0) - 0 // quantity_available = on_hand - reserved(0)
  ).run();

  return c.json({ data: { id, ...body }, message: 'Product created' }, 201);
});

// PUT /api/products/:id
app.put('/:id', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const id = c.req.param('id');
  const body = await c.req.json();
  const ts = now();

  const existing = await db.prepare('SELECT id FROM products WHERE id = ? AND organization_id = ?').bind(id, orgId).first();
  if (!existing) return c.json({ error: 'Product not found' }, 404);

  await db.prepare(
    `UPDATE products SET category_id=?, sku=?, barcode=?, name=?, short_name=?, description=?, image_url=?, unit=?, cost_price=?, selling_price=?, wholesale_price=?, min_price=?, min_stock_level=?, max_stock_level=?, reorder_point=?, brand=?, origin=?, updated_at=? WHERE id=? AND organization_id=?`
  ).bind(
    body.category_id || null, body.sku, body.barcode || null,
    body.name, body.short_name || null, body.description || null, body.image_url || null,
    body.unit || 'PCS', body.cost_price || 0, body.selling_price || 0,
    body.wholesale_price || null, body.min_price || null,
    body.min_stock_level || 0, body.max_stock_level || null, body.reorder_point || null,
    body.brand || null, body.origin || null, ts, id, orgId
  ).run();

  return c.json({ message: 'Product updated' });
});

// DELETE /api/products/:id (soft delete)
app.delete('/:id', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const id = c.req.param('id');
  await db.prepare('UPDATE products SET is_active = 0, updated_at = ? WHERE id = ? AND organization_id = ?').bind(now(), id, orgId).run();
  return c.json({ message: 'Product deleted' });
});

export default app;