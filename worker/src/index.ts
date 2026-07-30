import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import type { Bindings, Variables } from './types';
import { cfAccessAuth } from './middleware/auth';

import products from './routes/products';
import categories from './routes/categories';
import suppliers from './routes/suppliers';
import warehouses from './routes/warehouses';
import orders from './routes/orders';
import inventory from './routes/inventory';
import reports from './routes/reports';
import notifications from './routes/notifications';
import auditLogs from './routes/audit-logs';
import templates from './routes/templates';
import users from './routes/users';
import sync from './routes/sync';
import d1 from './routes/d1';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

app.use('*', logger());
app.use('*', cors({
  origin: (origin, c) => {
    const allowed = (c.env as any).CORS_ORIGIN || '';
    const list = allowed.split(',').map((s: string) => s.trim()).filter(Boolean);
    if (list.length === 0) return null;
    if (list.includes('*')) return '*';
    const match = list.some((entry: string) => {
      if (entry === origin) return true;
      if (entry.includes('*.')) {
        const pattern = entry.replace(/\*\./g, '[^.]+\\.');
        return new RegExp('^' + pattern + '$').test(origin || '');
      }
      return false;
    });
    return match ? origin : null;
  },
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization', 'CF-Access-Jwt-Assertion', 'X-User-Email'],
  credentials: true,
  maxAge: 86400,
}));

app.get('/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }));

app.use('/api/*', cfAccessAuth);

app.route('/api/products', products);
app.route('/api/categories', categories);
app.route('/api/suppliers', suppliers);
app.route('/api/warehouses', warehouses);
app.route('/api/orders', orders);
app.route('/api/inventory', inventory);
app.route('/api/reports', reports);
app.route('/api/notifications', notifications);
app.route('/api/audit-logs', auditLogs);
app.route('/api/templates', templates);
app.route('/api/users', users);
app.route('/api/sync', sync);
app.route('/api/d1', d1);

app.notFound((c) => c.json({ error: 'Not found' }, 404));

app.onError((err, c) => {
  console.error('Unhandled error:', err);
  return c.json({ error: 'Internal server error', message: err.message }, 500);
});

export default app;
