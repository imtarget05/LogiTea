import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

app.get('/dashboard', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');

  const [products, orders, revenue, lowStock] = await Promise.all([
    db.prepare('SELECT COUNT(*) as count FROM products WHERE organization_id = ? AND is_active = 1').bind(orgId).first(),
    db.prepare('SELECT COUNT(*) as count, SUM(total_amount) as total FROM sales_orders WHERE organization_id = ? AND status != ?').bind(orgId, 'CANCELLED').first(),
    db.prepare(`SELECT SUM(total_amount) as total FROM sales_orders WHERE organization_id = ? AND status = 'DELIVERED' AND order_date >= date('now', '-30 days')`).bind(orgId).first(),
    db.prepare('SELECT COUNT(*) as count FROM products WHERE organization_id = ? AND is_active = 1 AND min_stock_level > 0 AND quantity_on_hand <= min_stock_level').bind(orgId).first(),
  ]);

  return c.json({
    data: {
      total_products: (products as any)?.count || 0,
      total_orders: (orders as any)?.count || 0,
      total_revenue: (orders as any)?.total || 0,
      revenue_30d: (revenue as any)?.total || 0,
      low_stock_alerts: (lowStock as any)?.count || 0,
    }
  });
});

app.get('/sales', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const period = c.req.query('period') || '30';
  const rows = await db.prepare(
    `SELECT date(order_date) as date, COUNT(*) as orders, SUM(total_amount) as revenue
     FROM sales_orders WHERE organization_id = ? AND status != 'CANCELLED' AND order_date >= date('now', '-' || ? || ' days')
     GROUP BY date(order_date) ORDER BY date`
  ).bind(orgId, period).all();
  return c.json({ data: rows.results });
});

app.get('/top-products', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const rows = await db.prepare(
    `SELECT p.id, p.name, p.sku, SUM(oi.quantity) as total_sold, SUM(oi.total_amount) as total_revenue
     FROM sales_order_items oi
     JOIN products p ON oi.product_id = p.id
     JOIN sales_orders o ON oi.sales_order_id = o.id
     WHERE o.organization_id = ? AND o.status != 'CANCELLED'
     GROUP BY p.id ORDER BY total_sold DESC LIMIT 10`
  ).bind(orgId).all();
  return c.json({ data: rows.results });
});

export default app;