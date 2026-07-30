/** Generate a UUID v4 */
export function uuid(): string {
  return crypto.randomUUID();
}

/** Current ISO timestamp */
export function now(): string {
  return new Date().toISOString();
}

/** Parse pagination params */
export function paginate(c: { req: { query: (k: string) => string | undefined } }) {
  const page = Math.max(1, parseInt(c.req.query('page') || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(c.req.query('limit') || '20', 10)));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

/**
 * Atomically generate the next sequence number for a given counter.
 * Uses UPSERT to be concurrency-safe in D1.
 * Returns the new value (1-based).
 */
export async function nextSequence(db: D1Database, orgId: string, counterName: string): Promise<number> {
  const ts = now();
  await db.prepare(
    `INSERT INTO sequence_counters (organization_id, counter_name, last_value, updated_at)
     VALUES (?, ?, 1, ?)
     ON CONFLICT(organization_id, counter_name) DO UPDATE SET
       last_value = last_value + 1,
       updated_at = ?`
  ).bind(orgId, counterName, ts, ts).run();
  const row = await db.prepare(
    'SELECT last_value as value FROM sequence_counters WHERE organization_id = ? AND counter_name = ?'
  ).bind(orgId, counterName).first<{ value: number }>();
  return row?.value || 1;
}

/**
 * Generate a padded order number from a sequence value.
 */
export function formatOrderNumber(prefix: string, value: number): string {
  return `${prefix}-${String(value).padStart(6, '0')}`;
}