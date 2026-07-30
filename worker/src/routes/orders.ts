import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';
import { uuid, now, paginate, nextSequence, formatOrderNumber } from '../helpers';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

app.get('/', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const { limit, offset } = paginate(c);
  const status = c.req.query('status');

  let where = 'o.organization_id = ?';
  const params: any[] = [orgId];

  if (status) {
    where += ' AND o.status = ?';
    params.push(status);
  }

  const countResult = await db.prepare(`SELECT COUNT(*) as total FROM sales_orders o WHERE ${where}`).bind(...params).first<{ total: number }>();
  const rows = await db.prepare(
    `SELECT o.*, u.full_name as created_by_name FROM sales_orders o LEFT JOIN users u ON o.created_by = u.id WHERE ${where} ORDER BY o.created_at DESC LIMIT ? OFFSET ?`
  ).bind(...params, limit, offset).all();

  return c.json({ data: rows.results, total: countResult?.total || 0 });
});

app.get('/:id', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const id = c.req.param('id');

  const order = await db.prepare('SELECT * FROM sales_orders WHERE id = ? AND organization_id = ?').bind(id, orgId).first();
  if (!order) return c.json({ error: 'Order not found' }, 404);

  const items = await db.prepare(
    `SELECT oi.*, p.name as product_name, p.sku as product_sku
     FROM sales_order_items oi JOIN products p ON oi.product_id = p.id
     WHERE oi.sales_order_id = ?`
  ).bind(id).all();

  return c.json({ data: { ...order, items: items.results } });
});

app.post('/', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const user = c.get('user');
  const body = await c.req.json();

  if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
    return c.json({ error: 'Order must have at least one item' }, 400);
  }

  const orderId = uuid();
  const ts = now();
  const seq = await nextSequence(db, orgId, 'sales_order');
  const orderNumber = formatOrderNumber('SO', seq);

  const warehouse = body.warehouse_id
    ? await db.prepare('SELECT id FROM warehouses WHERE id = ? AND organization_id = ?').bind(body.warehouse_id, orgId).first()
    : await db.prepare('SELECT id FROM warehouses WHERE organization_id = ? AND is_default = 1').bind(orgId).first();

  if (!warehouse) {
    return c.json({ error: 'No warehouse found. Create a warehouse first.' }, 400);
  }
  const warehouseId = (warehouse as any).id;

  let subtotal = 0;
  const orderItems: any[] = [];

  for (const item of body.items) {
    if (!item.product_id) {
      return c.json({ error: 'Each item must have a product_id' }, 400);
    }
    const product = await db.prepare(
      'SELECT id, name, sku, selling_price, quantity_on_hand, quantity_available FROM products WHERE id = ? AND organization_id = ? AND is_active = 1'
    ).bind(item.product_id, orgId).first<any>();

    if (!product) {
      return c.json({ error: `Product ${item.product_id} not found` }, 400);
    }

    const qty = Number(item.quantity) || 1;
    if (qty <= 0) {
      return c.json({ error: `Invalid quantity for "${product.name}"` }, 400);
    }
    const unitPrice = item.unit_price ?? product.selling_price ?? 0;
    const discount = item.discount_amount || 0;
    const totalAmount = (unitPrice * qty) - discount;

    if (product.quantity_available < qty) {
      return c.json({
        error: `Insufficient stock for "${product.name}" (SKU: ${product.sku}). Available: ${product.quantity_available}, Requested: ${qty}`
      }, 400);
    }

    subtotal += totalAmount;
    orderItems.push({
      id: uuid(),
      product_id: product.id,
      quantity: qty,
      unit_price: unitPrice,
      discount_amount: discount,
      total_amount: totalAmount,
      notes: item.notes || null,
      quantity_before: product.quantity_on_hand,
    });
  }

  const taxAmount = body.tax_amount || 0;
  const discountAmount = body.discount_amount || 0;
  const shippingFee = body.shipping_fee || 0;
  const totalAmount = subtotal + taxAmount - discountAmount + shippingFee;

  const stmts: D1PreparedStatement[] = [];

  stmts.push(db.prepare(
    `INSERT INTO sales_orders (id, organization_id, warehouse_id, order_number, customer_name, customer_phone, customer_email, customer_address, order_date, status, subtotal, tax_amount, discount_amount, shipping_fee, total_amount, payment_status, payment_method, notes, created_by, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  ).bind(
    orderId, orgId, warehouseId, orderNumber,
    body.customer_name || null, body.customer_phone || null,
    body.customer_email || null, body.customer_address || null,
    ts, 'CONFIRMED', subtotal, taxAmount, discountAmount, shippingFee, totalAmount,
    body.payment_status || 'UNPAID', body.payment_method || null,
    body.notes || null, user.id, ts, ts
  ));

  for (const item of orderItems) {
    stmts.push(db.prepare(
      'INSERT INTO sales_order_items (id, sales_order_id, product_id, variant_id, quantity, unit_price, discount_amount, total_amount, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)'
    ).bind(item.id, orderId, item.product_id, null, item.quantity, item.unit_price, item.discount_amount, item.total_amount, item.notes, ts));

    const newQty = item.quantity_before - item.quantity;
    stmts.push(db.prepare(
      'UPDATE products SET quantity_on_hand = quantity_on_hand - ?, quantity_available = quantity_available - ?, updated_at = ? WHERE id = ?'
    ).bind(item.quantity, item.quantity, ts, item.product_id));

    stmts.push(db.prepare(
      `INSERT INTO stock_movements (id, organization_id, warehouse_id, product_id, variant_id, movement_type, quantity, reference_type, reference_id, reference_number, quantity_before, quantity_after, notes, created_by, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ).bind(
      uuid(), orgId, warehouseId, item.product_id, null,
      'SALE_OUT', -item.quantity, 'SALES_ORDER', orderId, orderNumber,
      item.quantity_before, newQty,
      `Auto deducted for order ${orderNumber}`, user.id, ts
    ));
  }

  stmts.push(db.prepare(
    'INSERT INTO audit_logs (id, organization_id, user_id, action, entity_type, entity_id, new_values, created_at) VALUES (?,?,?,?,?,?,?,?)'
  ).bind(uuid(), orgId, user.id, 'CREATE', 'SALES_ORDER', orderId, JSON.stringify({ order_number: orderNumber, total: totalAmount, items: orderItems.length }), ts));

  await db.batch(stmts);

  return c.json({
    data: { id: orderId, order_number: orderNumber, total_amount: totalAmount, items_count: orderItems.length },
    message: `Order ${orderNumber} created successfully`
  }, 201);
});

app.patch('/:id/status', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json();

  if (!body.status) {
    return c.json({ error: 'status is required' }, 400);
  }

  const order = await db.prepare('SELECT * FROM sales_orders WHERE id = ? AND organization_id = ?').bind(id, orgId).first<any>();
  if (!order) return c.json({ error: 'Order not found' }, 404);

  const validTransitions: Record<string, string[]> = {
    PENDING: ['CONFIRMED', 'CANCELLED'],
    CONFIRMED: ['PROCESSING', 'CANCELLED'],
    PROCESSING: ['SHIPPED', 'CANCELLED'],
    SHIPPED: ['DELIVERED', 'RETURNED'],
    DELIVERED: ['RETURNED'],
  };

  const allowed = validTransitions[order.status] || [];
  if (!allowed.includes(body.status)) {
    return c.json({ error: `Cannot transition from ${order.status} to ${body.status}` }, 400);
  }

  const ts = now();
  const stmts: D1PreparedStatement[] = [];

  if (body.status === 'CANCELLED') {
    const items = await db.prepare('SELECT * FROM sales_order_items WHERE sales_order_id = ?').bind(id).all();
    for (const item of items.results as any[]) {
      stmts.push(db.prepare(
        'UPDATE products SET quantity_on_hand = quantity_on_hand + ?, quantity_available = quantity_available + ?, updated_at = ? WHERE id = ?'
      ).bind(item.quantity, item.quantity, ts, item.product_id));

      stmts.push(db.prepare(
        `INSERT INTO stock_movements (id, organization_id, warehouse_id, product_id, movement_type, quantity, reference_type, reference_id, reference_number, notes, created_by, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
      ).bind(uuid(), orgId, order.warehouse_id, item.product_id, 'CANCEL_RETURN', item.quantity, 'SALES_ORDER', id, order.order_number, 'Stock restored due to order cancellation', user.id, ts));
    }
  }

  stmts.push(db.prepare('UPDATE sales_orders SET status = ?, updated_at = ? WHERE id = ?').bind(body.status, ts, id));

  stmts.push(db.prepare(
    'INSERT INTO audit_logs (id, organization_id, user_id, action, entity_type, entity_id, old_values, new_values, created_at) VALUES (?,?,?,?,?,?,?,?,?)'
  ).bind(uuid(), orgId, user.id, 'UPDATE_STATUS', 'SALES_ORDER', id, JSON.stringify({ status: order.status }), JSON.stringify({ status: body.status }), ts));

  await db.batch(stmts);

  return c.json({ message: `Order status updated to ${body.status}` });
});

app.get('/purchase', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const { limit, offset } = paginate(c);
  const rows = await db.prepare(
    `SELECT po.*, s.name as supplier_name, u.full_name as created_by_name
     FROM purchase_orders po LEFT JOIN suppliers s ON po.supplier_id = s.id LEFT JOIN users u ON po.created_by = u.id
     WHERE po.organization_id = ? ORDER BY po.created_at DESC LIMIT ? OFFSET ?`
  ).bind(orgId, limit, offset).all();
  return c.json({ data: rows.results });
});

app.post('/purchase', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const user = c.get('user');
  const body = await c.req.json();

  if (!body.supplier_id || !body.warehouse_id) {
    return c.json({ error: 'supplier_id and warehouse_id are required' }, 400);
  }
  if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
    return c.json({ error: 'Purchase order must have at least one item' }, 400);
  }

  const poId = uuid();
  const ts = now();
  const seq = await nextSequence(db, orgId, 'purchase_order');
  const poNumber = formatOrderNumber('PO', seq);

  let subtotal = 0;
  const stmts: D1PreparedStatement[] = [];

  const poItems = (body.items || []).map((item: any) => {
    const total = (item.cost_price || 0) * (item.quantity || 0);
    subtotal += total;
    return { id: uuid(), product_id: item.product_id, quantity: item.quantity || 0, cost_price: item.cost_price || 0, total_amount: total, notes: item.notes || null };
  });

  stmts.push(db.prepare(
    `INSERT INTO purchase_orders (id, organization_id, warehouse_id, supplier_id, po_number, order_date, expected_date, status, subtotal, total_amount, notes, created_by, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  ).bind(poId, orgId, body.warehouse_id, body.supplier_id, poNumber, ts, body.expected_date || null, 'DRAFT', subtotal, subtotal, body.notes || null, user.id, ts, ts));

  for (const item of poItems) {
    stmts.push(db.prepare(
      'INSERT INTO purchase_order_items (id, purchase_order_id, product_id, quantity, cost_price, total_amount, notes, created_at) VALUES (?,?,?,?,?,?,?,?)'
    ).bind(item.id, poId, item.product_id, item.quantity, item.cost_price, item.total_amount, item.notes, ts));
  }

  await db.batch(stmts);

  return c.json({ data: { id: poId, po_number: poNumber, total_amount: subtotal }, message: 'Purchase order created' }, 201);
});

app.post('/purchase/:id/receive', async (c) => {
  const db = c.env.DB;
  const orgId = c.get('orgId');
  const user = c.get('user');
  const poId = c.req.param('id');

  const po = await db.prepare('SELECT * FROM purchase_orders WHERE id = ? AND organization_id = ?').bind(poId, orgId).first<any>();
  if (!po) return c.json({ error: 'Purchase order not found' }, 404);
  if (po.status === 'RECEIVED') return c.json({ error: 'Already received' }, 400);

  const items = await db.prepare('SELECT * FROM purchase_order_items WHERE purchase_order_id = ?').bind(poId).all();
  const ts = now();
  const stmts: D1PreparedStatement[] = [];

  for (const item of items.results as any[]) {
    const product = await db.prepare('SELECT quantity_on_hand FROM products WHERE id = ?').bind(item.product_id).first<any>();
    const qtyBefore = product?.quantity_on_hand || 0;
    const qtyAfter = qtyBefore + item.quantity;

    stmts.push(db.prepare(
      'UPDATE products SET quantity_on_hand = quantity_on_hand + ?, quantity_available = quantity_available + ?, cost_price = ?, updated_at = ? WHERE id = ?'
    ).bind(item.quantity, item.quantity, item.cost_price, ts, item.product_id));

    stmts.push(db.prepare(
      'UPDATE purchase_order_items SET received_quantity = ? WHERE id = ?'
    ).bind(item.quantity, item.id));

    stmts.push(db.prepare(
      `INSERT INTO stock_movements (id, organization_id, warehouse_id, product_id, movement_type, quantity, cost_per_unit, total_cost, reference_type, reference_id, reference_number, quantity_before, quantity_after, notes, created_by, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ).bind(uuid(), orgId, po.warehouse_id, item.product_id, 'PURCHASE_IN', item.quantity, item.cost_price, item.total_amount, 'PURCHASE_ORDER', poId, po.po_number, qtyBefore, qtyAfter, `Received from PO ${po.po_number}`, user.id, ts));
  }

  stmts.push(db.prepare('UPDATE purchase_orders SET status = ?, received_date = ?, updated_at = ? WHERE id = ?').bind('RECEIVED', ts, ts, poId));

  await db.batch(stmts);

  return c.json({ message: `Purchase order ${po.po_number} received. Stock updated.` });
});

export default app;