import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';
import { uuid, now } from '../helpers';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

app.get('/', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const rows = await db.prepare(
    'SELECT * FROM order_templates WHERE organization_id = ? AND is_active = 1 ORDER BY name'
  ).bind(orgId).all();
  return c.json({ data: rows.results });
});

app.get('/:id', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const id = c.req.param('id');
  const template = await db.prepare('SELECT * FROM order_templates WHERE id = ? AND organization_id = ?').bind(id, orgId).first();
  if (!template) return c.json({ error: 'Template not found' }, 404);
  const items = await db.prepare(
    `SELECT ti.*, p.name as product_name, p.sku as product_sku
     FROM order_template_items ti JOIN products p ON ti.product_id = p.id WHERE ti.template_id = ?`
  ).bind(id).all();
  return c.json({ data: { ...template, items: items.results } });
});

app.post('/', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const user = c.get('user');
  const body = await c.req.json();
  const id = uuid();
  const ts = now();
  const stmts: D1PreparedStatement[] = [];

  stmts.push(db.prepare(
    'INSERT INTO order_templates (id, organization_id, name, description, supplier_id, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)'
  ).bind(id, orgId, body.name, body.description || null, body.supplier_id || null, user.id, ts, ts));

  for (const item of (body.items || [])) {
    stmts.push(db.prepare(
      'INSERT INTO order_template_items (id, template_id, product_id, default_quantity, notes, created_at) VALUES (?,?,?,?,?,?)'
    ).bind(uuid(), id, item.product_id, item.default_quantity || 1, item.notes || null, ts));
  }

  await db.batch(stmts);
  return c.json({ data: { id }, message: 'Template created' }, 201);
});

app.delete('/:id', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  await db.prepare('UPDATE order_templates SET is_active = 0, updated_at = ? WHERE id = ? AND organization_id = ?').bind(now(), c.req.param('id'), orgId).run();
  return c.json({ message: 'Template deleted' });
});

export default app;