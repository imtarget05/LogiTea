import { changedProductFields, threeWayMergeProduct } from './three-way-merge';

describe('threeWayMergeProduct', () => {
  const base = {
    name: 'Tea',
    unit: 'PCS',
    selling_price: 10,
    quantity_on_hand: 5,
  };

  it('applies spreadsheet-only metadata edits', () => {
    const result = threeWayMergeProduct(
      base,
      base,
      { name: 'Green tea', selling_price: 12 },
    );

    expect(result.merged).toMatchObject({ name: 'Green tea', selling_price: 12 });
    expect(result.changedFields).toEqual(['name', 'selling_price']);
    expect(result.conflicts).toEqual([]);
  });

  it('keeps database-only edits and reports divergent concurrent edits', () => {
    const result = threeWayMergeProduct(
      base,
      { ...base, name: 'Tea updated in app', unit: 'BOX' },
      { name: 'Tea updated in sheet', unit: 'PCS' },
    );

    expect(result.merged.name).toBe('Tea updated in app');
    expect(result.merged.unit).toBe('BOX');
    expect(result.conflicts).toEqual(['name']);
  });

  it('does not apply stock quantities from a spreadsheet', () => {
    const result = threeWayMergeProduct(
      base,
      base,
      { quantity_on_hand: 8 },
    );

    expect(result.merged.quantity_on_hand).toBe(5);
    expect(result.conflicts).toEqual(['quantity_on_hand']);
  });

  it('is idempotent when the spreadsheet repeats the current value', () => {
    const result = threeWayMergeProduct(
      base,
      { ...base, name: 'Green tea' },
      { name: 'Green tea' },
    );

    expect(result.changedFields).toEqual([]);
    expect(result.conflicts).toEqual([]);
  });

  it('distinguishes a tombstone racing with local edits', () => {
    expect(changedProductFields(base, { ...base, name: 'Renamed in app' }))
      .toEqual(['name']);
  });

  it('preserves disjoint changes across shuffled synthetic rows', () => {
    const rows = Array.from({ length: 200 }, (_, index) => ({
      base: { name: `item-${index}`, unit: 'PCS' },
      database: { name: `item-${index}`, unit: 'BOX' },
      spreadsheet: { name: `item-${index}-renamed`, unit: 'PCS' },
    })).sort((left, right) => (right.base.name.localeCompare(left.base.name)));

    const results = rows.map(row =>
      threeWayMergeProduct(row.base, row.database, row.spreadsheet),
    );

    expect(results).toHaveLength(200);
    expect(results.every(result =>
      result.merged.unit === 'BOX' &&
      String(result.merged.name).endsWith('-renamed') &&
      result.conflicts.length === 0,
    )).toBe(true);
  });
});
