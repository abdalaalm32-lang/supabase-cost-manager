import { describe, expect, it } from 'vitest';
import { completedWarehouseStocktakes, summarizeWarehouseStocktake, summarizeWarehouseStocktakeRecord } from './warehouseStocktakeReport';
describe('warehouse stocktake report', () => {
  it('isolates each report to its own stocktake even in the same warehouse', () => {
    const items = [
      { stocktake_id: 'first', book_qty: 3, counted_qty: 2, avg_cost: 100 },
      { stocktake_id: 'second', book_qty: 1, counted_qty: 3, avg_cost: 20 },
    ];
    expect(summarizeWarehouseStocktakeRecord('first', items)).toEqual({ shortageCount: 1, surplusCount: 0, shortageValue: 100, surplusValue: 0, netValue: -100 });
    expect(summarizeWarehouseStocktakeRecord('second', items)).toEqual({ shortageCount: 0, surplusCount: 1, shortageValue: 0, surplusValue: 40, netValue: 40 });
  });
  it('includes warehouses only, never branch stocktakes', () => {
    const rows = [
      { id: 'warehouse', warehouse_id: 'w', status: 'مكتمل' },
      { id: 'branch', warehouse_id: null, branch_id: 'b', status: 'مكتمل' },
    ];
    expect(completedWarehouseStocktakes(rows).map(r => r.id)).toEqual(['warehouse']);
  });
  it('excludes draft and archived records and respects the chosen warehouse', () => {
    const rows = [
      { id: 'completed', warehouse_id: 'w', status: 'مكتمل' },
      { id: 'draft', warehouse_id: 'w', status: 'مسودة' },
      { id: 'archived', warehouse_id: 'w', status: 'مؤرشف' },
      { id: 'another', warehouse_id: 'other', status: 'مكتمل' },
    ];
    expect(completedWarehouseStocktakes(rows, 'w').map(r => r.id)).toEqual(['completed']);
  });
  it('counts shortage and surplus separately and nets only financial values', () => {
    expect(summarizeWarehouseStocktake([
      { book_qty: 3, counted_qty: 2, avg_cost: 100 },
      { book_qty: 1, counted_qty: 3, avg_cost: 20 },
      { book_qty: 5, counted_qty: 5, avg_cost: 90 },
    ])).toEqual({ shortageCount: 1, surplusCount: 1, shortageValue: 100, surplusValue: 40, netValue: -60 });
  });
  it('retains a 0.001 shortage without counting floating point residue', () => {
    const r = summarizeWarehouseStocktake([
      { book_qty: 0.002, counted_qty: 0.001, avg_cost: 1000 },
      { book_qty: 0.4, counted_qty: 0.40000000001, avg_cost: 100 },
    ]);
    expect(r.shortageCount).toBe(1);
    expect(r.surplusCount).toBe(0);
    expect(r.netValue).toBe(-1);
  });
});
