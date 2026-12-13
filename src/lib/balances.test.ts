import { describe, expect, it } from 'vitest';
import { computeBalances, groupTotalSpent, receiptShares, settleUp } from './balances';
import type { Expense, Group, Person } from './types';

const people: Person[] = ['ana', 'ben', 'cam', 'dee'].map((id) => ({ id, name: id, color: '#000' }));
const ids = people.map((p) => p.id);
const group = (expenses: Expense[]): Pick<Group, 'people' | 'expenses'> => ({ people, expenses });
const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);

describe('computeBalances', () => {
  it('splits a simple expense equally', () => {
    const b = computeBalances(
      group([
        { kind: 'simple', id: '1', title: 'Pizza', amount: 4000, paidBy: 'ana', mode: 'equal', date: '',
          splits: ids.map((personId) => ({ personId, value: 1 })) },
      ]),
    );
    expect(b).toEqual({ ana: 3000, ben: -1000, cam: -1000, dee: -1000 });
  });

  it('respects who was included in an equal split', () => {
    const b = computeBalances(
      group([
        { kind: 'simple', id: '1', title: 'Cab', amount: 1000, paidBy: 'ben', mode: 'equal', date: '',
          splits: [{ personId: 'ana', value: 1 }, { personId: 'ben', value: 1 }, { personId: 'cam', value: 0 }] },
      ]),
    );
    expect(b).toEqual({ ana: -500, ben: 500, cam: 0, dee: 0 });
  });

  it('supports exact amounts and shares', () => {
    const b = computeBalances(
      group([
        { kind: 'simple', id: '1', title: 'Groceries', amount: 3000, paidBy: 'cam', mode: 'exact', date: '',
          splits: [{ personId: 'ana', value: 1000 }, { personId: 'cam', value: 2000 }] },
        { kind: 'simple', id: '2', title: 'Cabin', amount: 9000, paidBy: 'dee', mode: 'shares', date: '',
          splits: [{ personId: 'ben', value: 2 }, { personId: 'dee', value: 1 }] },
      ]),
    );
    expect(b).toEqual({ ana: -1000, ben: -6000, cam: 1000, dee: 6000 });
  });

  it('counts payments back', () => {
    const b = computeBalances(
      group([
        { kind: 'simple', id: '1', title: 'Tickets', amount: 2000, paidBy: 'ana', mode: 'equal', date: '',
          splits: [{ personId: 'ana', value: 1 }, { personId: 'ben', value: 1 }] },
        { kind: 'payment', id: '2', from: 'ben', to: 'ana', amount: 1000, date: '' },
      ]),
    );
    expect(b).toEqual({ ana: 0, ben: 0, cam: 0, dee: 0 });
  });

  it('always sums to zero', () => {
    const b = computeBalances(
      group([
        { kind: 'simple', id: '1', title: 'x', amount: 1001, paidBy: 'ana', mode: 'equal', date: '',
          splits: ids.map((personId) => ({ personId, value: 1 })) },
        { kind: 'receipt', id: '2', title: 'y', paidBy: 'ben', tax: 133, tip: 250, date: '',
          items: [
            { id: 'a', name: 'Burger', price: 1599, sharedBy: ['ana'] },
            { id: 'b', name: 'Nachos', price: 1299, sharedBy: ['ana', 'cam', 'dee'] },
            { id: 'c', name: 'Water', price: 0, sharedBy: [] },
          ] },
      ]),
    );
    expect(sum(b)).toBe(0);
  });
});

describe('receiptShares', () => {
  it('charges people for their items plus a fair slice of tax and tip', () => {
    const shares = receiptShares(
      {
        items: [
          { id: '1', name: 'Steak', price: 3000, sharedBy: ['ana'] },
          { id: '2', name: 'Salad', price: 1000, sharedBy: ['ben'] },
        ],
        tax: 520,
        tip: 800,
      },
      ['ana', 'ben'],
    );
    // Ana ordered 75% of the food, so she pays 75% of tax and tip.
    expect(shares).toEqual({ ana: 3000 + 390 + 600, ben: 1000 + 130 + 200 });
  });

  it('splits unclaimed items between everyone', () => {
    const shares = receiptShares({ items: [{ id: '1', name: 'Fries', price: 900, sharedBy: [] }], tax: 0, tip: 0 }, ['ana', 'ben', 'cam']);
    expect(shares).toEqual({ ana: 300, ben: 300, cam: 300 });
  });
});

describe('settleUp', () => {
  it('settles everyone with at most n - 1 payments', () => {
    const balances = { ana: 3000, ben: -1000, cam: -1500, dee: -500 };
    const t = settleUp(balances);
    expect(t.length).toBeLessThanOrEqual(3);
    const after = { ...balances } as Record<string, number>;
    for (const { from, to, amount } of t) {
      expect(amount).toBeGreaterThan(0);
      after[from] += amount;
      after[to] -= amount;
    }
    expect(Object.values(after).every((v) => v === 0)).toBe(true);
  });

  it('returns nothing when everyone is square', () => {
    expect(settleUp({ ana: 0, ben: 0 })).toEqual([]);
  });
});

describe('groupTotalSpent', () => {
  it('ignores payments between friends', () => {
    expect(
      groupTotalSpent(
        group([
          { kind: 'simple', id: '1', title: 'x', amount: 500, paidBy: 'ana', mode: 'equal', date: '', splits: [{ personId: 'ana', value: 1 }] },
          { kind: 'payment', id: '2', from: 'ben', to: 'ana', amount: 300, date: '' },
        ]),
      ),
    ).toBe(500);
  });
});
