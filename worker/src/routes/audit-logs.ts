import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';
import { paginate } from '../helpers';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

app.get('/', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const { limit, offset } = paginate(c);
  const entityType = c.req.query('entity_type');
  const userId = c.req.query('user_id');

  let where = 'al.organization_id = ?';
  const params: any[] = [orgId];
  if (entityType) { where += ' AND al.entity_type = ?'; params.push(entityType); }
  if (userId) { where += ' AND al.user_id = ?'; params.push(userId); }

  const rows = await db.prepare(
    `SELECT al.*, u.full_name as user_name FROM audit_logs al LEFT JOIN users u ON al.user_id = u.id WHERE ${where} ORDER BY al.created_at DESC LIMIT ? OFFSET ?`
  ).bind(...params, limit, offset).all();

  return c.json({ data: rows.results });
});

export default app;