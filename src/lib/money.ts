import type { Cents } from './types';

/**
 * Turns user input like "12", "12.5", "$12.50", "1,234.56" or "12,50" into cents.
 * Returns null if it isn't a sensible amount.
 */
export function parseMoney(input: string): Cents | null {
  let s = input.trim().replace(/[$€£\s]/g, '');
  if (!s) return null;
  const negative = s.startsWith('-');
  if (negative) s = s.slice(1);

  // "12,50" (comma as decimal separator) vs "1,234.56" (comma as thousands separator)
  if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.');
  else s = s.replace(/,/g, '');

  if (!/^\d*(\.\d{0,2})?$/.test(s) || s === '' || s === '.') return null;
  const [whole, frac = ''] = s.split('.');
  const cents = Number(whole || '0') * 100 + Number((frac + '00').slice(0, 2));
  if (!Number.isSafeInteger(cents)) return null;
  return negative ? -cents : cents;
}

const formatters = new Map<string, Intl.NumberFormat>();

export function formatMoney(cents: Cents, currency = 'CAD'): string {
  let f = formatters.get(currency);
  if (!f) {
    f = new Intl.NumberFormat('en-CA', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' });
    formatters.set(currency, f);
  }
  return f.format(cents / 100);
}

/** Cents as a plain editable string, e.g. 1250 -> "12.50". */
export function centsToInput(cents: Cents): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/**
 * Splits `total` into `n` parts that differ by at most one cent and add up exactly.
 * splitEvenly(1000, 3) -> [334, 333, 333]
 */
export function splitEvenly(total: Cents, n: number): Cents[] {
  if (n <= 0) return [];
  const sign = total < 0 ? -1 : 1;
  const abs = Math.abs(total);
  const base = Math.floor(abs / n);
  const extra = abs - base * n;
  return Array.from({ length: n }, (_, i) => sign * (base + (i < extra ? 1 : 0)));
}

/**
 * Splits `total` in proportion to `weights` using the largest-remainder method,
 * so the parts always add up to exactly `total`.
 * allocate(100, [1, 1, 1]) -> [34, 33, 33]
 */
export function allocate(total: Cents, weights: number[]): Cents[] {
  const n = weights.length;
  if (n === 0) return [];
  const sumW = weights.reduce((a, w) => a + Math.max(0, w), 0);
  if (sumW <= 0) return splitEvenly(total, n);

  const sign = total < 0 ? -1 : 1;
  const abs = Math.abs(total);
  const exact = weights.map((w) => (Math.max(0, w) / sumW) * abs);
  const parts = exact.map(Math.floor);
  let leftover = abs - parts.reduce((a, b) => a + b, 0);

  // Hand out the leftover cents to the biggest fractional remainders (ties: earliest first).
  const order = exact
    .map((x, i) => ({ i, rem: x - Math.floor(x) }))
    .sort((a, b) => b.rem - a.rem || a.i - b.i);
  for (let k = 0; leftover > 0; k = (k + 1) % n, leftover--) parts[order[k].i] += 1;

  return parts.map((p) => sign * p);
}
