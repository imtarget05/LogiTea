import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';
import { now } from '../helpers';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// GET /api/users/me
app.get('/me', async (c) => {
  const user = c.get('user');
  return c.json({ data: user });
});

// GET /api/users - list org users
app.get('/', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const rows = await db.prepare(
    'SELECT id, email, full_name, role, avatar_url, is_active, created_at FROM users WHERE organization_id = ? ORDER BY full_name'
  ).bind(orgId).all();
  return c.json({ data: rows.results });
});

// PUT /api/users/:id/role - update user role (admin only)
app.put('/:id/role', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const currentUser = c.get('user');

  if (currentUser.role !== 'ADMIN' && currentUser.role !== 'OWNER') {
    return c.json({ error: 'Only admins can change user roles' }, 403);
  }

  const id = c.req.param('id');
  const body = await c.req.json();
  const validRoles = ['OWNER', 'ADMIN', 'MANAGER', 'STAFF', 'VIEWER'];
  if (!validRoles.includes(body.role)) {
    return c.json({ error: `Invalid role. Must be one of: ${validRoles.join(', ')}` }, 400);
  }

  await db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ? AND organization_id = ?')
    .bind(body.role, now(), id, orgId).run();

  return c.json({ message: 'User role updated' });
});

export default app;