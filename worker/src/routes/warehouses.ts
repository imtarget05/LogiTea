import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';
import { uuid, now } from '../helpers';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

app.get('/', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const rows = await db.prepare(
    'SELECT w.*, u.full_name as manager_name FROM warehouses w LEFT JOIN users u ON w.manager_id = u.id WHERE w.organization_id = ? AND w.is_active = 1 ORDER BY w.name'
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
    'INSERT INTO warehouses (id, organization_id, name, code, address, manager_id, is_default, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)'
  ).bind(id, orgId, body.name, body.code, body.address || null, body.manager_id || null, body.is_default ? 1 : 0, ts, ts).run();
  return c.json({ data: { id, ...body }, message: 'Warehouse created' }, 201);
});

app.put('/:id', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const id = c.req.param('id');
  const body = await c.req.json();
  await db.prepare(
    'UPDATE warehouses SET name=?, code=?, address=?, manager_id=?, is_default=?, updated_at=? WHERE id=? AND organization_id=?'
  ).bind(body.name, body.code, body.address || null, body.manager_id || null, body.is_default ? 1 : 0, now(), id, orgId).run();
  return c.json({ message: 'Warehouse updated' });
});

app.delete('/:id', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  await db.prepare('UPDATE warehouses SET is_active = 0, updated_at = ? WHERE id = ? AND organization_id = ?').bind(now(), c.req.param('id'), orgId).run();
  return c.json({ message: 'Warehouse deleted' });
});

export default app;