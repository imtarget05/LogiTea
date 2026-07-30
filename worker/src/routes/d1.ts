import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// POST /api/d1/execute - Internal endpoint for backend to run SQL queries
app.post('/execute', async (c) => {
  const apiKey = c.req.header('X-Internal-Key');
  const expectedKey = c.env.INTERNAL_API_KEY;

  if (!expectedKey || apiKey !== expectedKey) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const body = await c.req.json();
  const { sql, params = [] } = body;

  if (!sql || typeof sql !== 'string') {
    return c.json({ error: 'Missing or invalid SQL' }, 400);
  }

  try {
    const stmt = c.env.DB.prepare(sql);
    if (Array.isArray(params) && params.length > 0) {
      stmt.bind(...params);
    }

    const raw = sql.trim().toUpperCase();
    if (raw.startsWith('SELECT') || raw.startsWith('WITH')) {
      const result = await stmt.all();
      return c.json({ data: result.results, success: true });
    } else {
      const result = await stmt.run();
      return c.json({ data: result, success: true });
    }
  } catch (err: any) {
    return c.json({ error: err.message, success: false }, 500);
  }
});

// POST /api/d1/batch - Execute multiple SQL statements
app.post('/batch', async (c) => {
  const apiKey = c.req.header('X-Internal-Key');
  const expectedKey = c.env.INTERNAL_API_KEY;

  if (!expectedKey || apiKey !== expectedKey) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const body = await c.req.json();
  const { statements } = body;

  if (!Array.isArray(statements) || statements.length === 0) {
    return c.json({ error: 'Missing or invalid statements array' }, 400);
  }

  try {
    const stmts = statements.map((s: { sql: string; params?: any[] }) => {
      const stmt = c.env.DB.prepare(s.sql);
      if (s.params && s.params.length > 0) {
        stmt.bind(...s.params);
      }
      return stmt;
    });

    const results = await c.env.DB.batch(stmts);
    return c.json({ data: results, success: true });
  } catch (err: any) {
    return c.json({ error: err.message, success: false }, 500);
  }
});

export default app;