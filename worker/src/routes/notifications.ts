import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';
import { uuid, now, paginate } from '../helpers';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

app.get('/', async (c) => {
  const db = c.env.DB;
  const user = c.get('user');
  const { limit, offset } = paginate(c);
  const unreadOnly = c.req.query('unread') === 'true';

  let where = 'user_id = ?';
  const params: any[] = [user.id];
  if (unreadOnly) { where += ' AND is_read = 0'; }

  const rows = await db.prepare(
    `SELECT * FROM notifications WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`
  ).bind(...params, limit, offset).all();

  const unread = await db.prepare('SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0').bind(user.id).first();

  return c.json({ data: rows.results, unread_count: (unread as any)?.count || 0 });
});

app.patch('/:id/read', async (c) => {
  const db = c.env.DB;
  const user = c.get('user');
  await db.prepare('UPDATE notifications SET is_read = 1, read_at = ? WHERE id = ? AND user_id = ?').bind(now(), c.req.param('id'), user.id).run();
  return c.json({ message: 'Marked as read' });
});

app.post('/read-all', async (c) => {
  const db = c.env.DB;
  const user = c.get('user');
  await db.prepare('UPDATE notifications SET is_read = 1, read_at = ? WHERE user_id = ? AND is_read = 0').bind(now(), user.id).run();
  return c.json({ message: 'All notifications marked as read' });
});

export default app;