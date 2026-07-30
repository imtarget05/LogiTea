import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';
import { uuid, now, paginate } from '../helpers';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

app.get('/', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const { limit, offset } = paginate(c);
  const rows = await db.prepare(
    'SELECT * FROM suppliers WHERE organization_id = ? AND is_active = 1 ORDER BY name LIMIT ? OFFSET ?'
  ).bind(orgId, limit, offset).all();
  return c.json({ data: rows.results });
});

app.get('/:id', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const row = await db.prepare('SELECT * FROM suppliers WHERE id = ? AND organization_id = ?').bind(c.req.param('id'), orgId).first();
  if (!row) return c.json({ error: 'Supplier not found' }, 404);
  return c.json({ data: row });
});

app.post('/', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const body = await c.req.json();
  const id = uuid();
  const ts = now();
  await db.prepare(
    'INSERT INTO suppliers (id, organization_id, code, name, contact_name, email, phone, address, tax_number, payment_terms, notes, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)'
  ).bind(id, orgId, body.code, body.name, body.contact_name || null, body.email || null, body.phone || null, body.address || null, body.tax_number || null, body.payment_terms || null, body.notes || null, ts, ts).run();
  return c.json({ data: { id, ...body }, message: 'Supplier created' }, 201);
});

app.put('/:id', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const id = c.req.param('id');
  const body = await c.req.json();
  await db.prepare(
    'UPDATE suppliers SET code=?, name=?, contact_name=?, email=?, phone=?, address=?, tax_number=?, payment_terms=?, notes=?, updated_at=? WHERE id=? AND organization_id=?'
  ).bind(body.code, body.name, body.contact_name || null, body.email || null, body.phone || null, body.address || null, body.tax_number || null, body.payment_terms || null, body.notes || null, now(), id, orgId).run();
  return c.json({ message: 'Supplier updated' });
});

app.delete('/:id', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  await db.prepare('UPDATE suppliers SET is_active = 0, updated_at = ? WHERE id = ? AND organization_id = ?').bind(now(), c.req.param('id'), orgId).run();
  return c.json({ message: 'Supplier deleted' });
});

export default app;