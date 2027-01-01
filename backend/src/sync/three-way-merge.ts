export const MERGEABLE_PRODUCT_FIELDS = [
  'name',
  'category_id',
  'unit',
  'cost_price',
  'selling_price',
  'min_stock_level',
  'barcode',
  'brand',
  'is_active',
  'quantity_on_hand',
] as const;

export type ProductSnapshot = Partial<Record<(typeof MERGEABLE_PRODUCT_FIELDS)[number], unknown>>;

export interface MergeResult {
  merged: ProductSnapshot;
  conflicts: string[];
  changedFields: string[];
}

function sameValue(left: unknown, right: unknown): boolean {
  if (left == null || right == null) return left == null && right == null;
  if (typeof left === 'number' || typeof right === 'number') {
    return Number(left) === Number(right);
  }
  return left === right;
}

export function changedProductFields(
  base: ProductSnapshot,
  current: ProductSnapshot,
): string[] {
  return MERGEABLE_PRODUCT_FIELDS.filter(
    field => !sameValue(base[field], current[field]),
  );
}

export function threeWayMergeProduct(
  base: ProductSnapshot,
  database: ProductSnapshot,
  spreadsheet: ProductSnapshot,
): MergeResult {
  const merged: ProductSnapshot = { ...database };
  const conflicts: string[] = [];
  const changedFields: string[] = [];

  for (const field of MERGEABLE_PRODUCT_FIELDS) {
    if (!(field in spreadsheet)) continue;

    const baseValue = base[field];
    const databaseValue = database[field];
    const spreadsheetValue = spreadsheet[field];
    const databaseChanged = !sameValue(databaseValue, baseValue);
    const spreadsheetChanged = !sameValue(spreadsheetValue, baseValue);

    if (!spreadsheetChanged || sameValue(spreadsheetValue, databaseValue)) continue;
    if (field === 'quantity_on_hand' || (databaseChanged && spreadsheetChanged)) {
      conflicts.push(field);
      continue;
    }

    merged[field] = spreadsheetValue;
    changedFields.push(field);
  }

  return { merged, conflicts, changedFields };
}
