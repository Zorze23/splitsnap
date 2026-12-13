import { describe, expect, it } from 'vitest';
import { parseReceiptText } from './receipt';

const RESTAURANT = `
THE HUNGRY MOOSE
123 Bank St, Ottawa ON
Server: Jess   Table 12   Guests 3
2x Poutine            18.00
Moose Burger          16.99
Caesar Salad          13.5O
Iced Tea               3.75
Subtotal              52.24
HST 13%                6.79
Tip                   10.00
TOTAL                 69.03
VISA **** 1234        69.03
Thank you! Come again
`;

describe('parseReceiptText', () => {
  it('pulls items, tax, tip and totals out of a restaurant receipt', () => {
    const r = parseReceiptText(RESTAURANT);
    expect(r.items).toEqual([
      { name: '2x Poutine', price: 1800 },
      { name: 'Moose Burger', price: 1699 },
      { name: 'Caesar Salad', price: 1350 }, // OCR read the 0 as an O
      { name: 'Iced Tea', price: 375 },
    ]);
    expect(r.subtotal).toBe(5224);
    expect(r.tax).toBe(679);
    expect(r.tip).toBe(1000);
    expect(r.total).toBe(6903);
    expect(r.warnings).toEqual([]);
  });

  it('adds up several tax lines and handles trailing tax flags', () => {
    const r = parseReceiptText(`MILK 2L  5.49 H\nBREAD 3.29\nGST 0.44\nPST 0.62\nTOTAL 9.84`);
    expect(r.items).toEqual([
      { name: 'MILK 2L', price: 549 },
      { name: 'BREAD', price: 329 },
    ]);
    expect(r.tax).toBe(106);
    expect(r.total).toBe(984);
  });

  it('strips SKU codes and keeps discounts', () => {
    const r = parseReceiptText(`004011 BANANAS 1.52\n2220001 COFFEE BEANS 12.99\nMEMBER DISCOUNT -2.00\nSUBTOTAL 12.51`);
    expect(r.items).toEqual([
      { name: 'BANANAS', price: 152 },
      { name: 'COFFEE BEANS', price: 1299 },
      { name: 'MEMBER DISCOUNT', price: -200 },
    ]);
    expect(r.warnings).toEqual([]);
  });

  it('warns when the numbers do not add up', () => {
    const r = parseReceiptText(`Wings 14.00\nSubtotal 20.00`);
    expect(r.warnings.length).toBe(1);
  });

  it('warns when it finds nothing', () => {
    expect(parseReceiptText('blurry nonsense').warnings[0]).toMatch(/No items/);
  });
});
