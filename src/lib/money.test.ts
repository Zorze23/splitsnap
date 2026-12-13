import { describe, expect, it } from 'vitest';
import { allocate, centsToInput, formatMoney, parseMoney, splitEvenly } from './money';

describe('parseMoney', () => {
  it('reads the usual ways people type amounts', () => {
    expect(parseMoney('12')).toBe(1200);
    expect(parseMoney('12.5')).toBe(1250);
    expect(parseMoney('$12.50')).toBe(1250);
    expect(parseMoney(' 1,234.56 ')).toBe(123456);
    expect(parseMoney('12,50')).toBe(1250);
    expect(parseMoney('.99')).toBe(99);
    expect(parseMoney('-3.10')).toBe(-310);
  });

  it('rejects nonsense', () => {
    for (const bad of ['', 'abc', '1.234', '12.3.4', '.', '$']) expect(parseMoney(bad)).toBeNull();
  });

  it('round-trips through the input format', () => {
    for (const c of [0, 5, 99, 100, 1250, 123456, -310]) expect(parseMoney(centsToInput(c))).toBe(c);
  });
});

describe('formatMoney', () => {
  it('formats cents as dollars', () => {
    expect(formatMoney(123456)).toBe('$1,234.56');
    expect(formatMoney(5)).toBe('$0.05');
  });
});

describe('splitEvenly', () => {
  it('never loses or invents a cent', () => {
    for (const total of [0, 1, 99, 100, 1000, 1001, 33333]) {
      for (let n = 1; n <= 9; n++) {
        const parts = splitEvenly(total, n);
        expect(parts).toHaveLength(n);
        expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
        expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('gives the extra cents to the first people', () => {
    expect(splitEvenly(1000, 3)).toEqual([334, 333, 333]);
  });

  it('handles negative amounts (discounts)', () => {
    expect(splitEvenly(-100, 3)).toEqual([-34, -33, -33]);
  });
});

describe('allocate', () => {
  it('splits proportionally and adds up exactly', () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(1000, [1, 3])).toEqual([250, 750]);
    expect(allocate(1301, [2000, 1000, 0])).toEqual([867, 434, 0]);
  });

  it('falls back to an even split when all weights are zero', () => {
    expect(allocate(10, [0, 0])).toEqual([5, 5]);
  });

  it('always sums to the total for random inputs', () => {
    let seed = 42;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (let t = 0; t < 500; t++) {
      const total = Math.floor(rand() * 100000);
      const weights = Array.from({ length: 1 + Math.floor(rand() * 8) }, () => Math.floor(rand() * 5000));
      const parts = allocate(total, weights);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
      parts.forEach((p) => expect(Number.isInteger(p)).toBe(true));
    }
  });
});
