import { describe, it, expect } from 'vitest';
import { stocktakeUnitCost, stocktakeValue } from './stocktakeValuation';
describe('stocktake site valuation', () => {
  it('uses warehouse WAC rather than the global 1150 cost', () => expect(stocktakeValue(1, stocktakeUnitCost(1150, 1050, 1150, true))).toBe(1050));
  it('uses branch WAC', () => expect(stocktakeUnitCost(1150, 1050, 1150, true)).toBe(1050));
  it('preserves a zero site cost', () => expect(stocktakeUnitCost(1150, 0, 1150, true)).toBe(0));
  it('does not rewrite finalized historical values', () => expect(stocktakeUnitCost(1150, 1050, 1150, false)).toBe(1150));
  it('calculates values before rounding the average', () => expect(stocktakeValue(5.5, 425 / 5.5)).toBeCloseTo(425, 8));
});
