import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';
import { uuid, now } from '../helpers';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

app.get('/', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const rows = await db.prepare(
    `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.is_active = 1) as product_count
     FROM categories c WHERE c.organization_id = ? AND c.is_active = 1 ORDER BY c.sort_order, c.name`
  ).bind(orgId).all();
  return c.json({ data: rows.results });
});

app.post('/', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const body = await c.req.json();
  const id = uuid();
  const ts = now();
  await db.prepare(
    'INSERT INTO categories (id, organization_id, parent_id, name, code, description, image_url, sort_order, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)'
  ).bind(id, orgId, body.parent_id || null, body.name, body.code || null, body.description || null, body.image_url || null, body.sort_order || 0, ts, ts).run();
  return c.json({ data: { id, ...body }, message: 'Category created' }, 201);
});

app.put('/:id', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const id = c.req.param('id');
  const body = await c.req.json();
  await db.prepare(
    'UPDATE categories SET parent_id=?, name=?, code=?, description=?, image_url=?, sort_order=?, updated_at=? WHERE id=? AND organization_id=?'
  ).bind(body.parent_id || null, body.name, body.code || null, body.description || null, body.image_url || null, body.sort_order || 0, now(), id, orgId).run();
  return c.json({ message: 'Category updated' });
});

app.delete('/:id', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const id = c.req.param('id');
  await db.prepare('UPDATE categories SET is_active = 0, updated_at = ? WHERE id = ? AND organization_id = ?').bind(now(), id, orgId).run();
  return c.json({ message: 'Category deleted' });
});

export default app;