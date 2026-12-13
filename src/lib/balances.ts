import { allocate, splitEvenly } from './money';
import type { Cents, Expense, Group, ReceiptExpense, Transfer } from './types';

export interface ExpenseEffect {
  /** How much each person put in. */
  paid: Record<string, Cents>;
  /** How much of the cost belongs to each person. */
  owes: Record<string, Cents>;
  total: Cents;
}

function add(map: Record<string, Cents>, id: string, amount: Cents) {
  map[id] = (map[id] ?? 0) + amount;
}

export function receiptSubtotal(e: Pick<ReceiptExpense, 'items'>): Cents {
  return e.items.reduce((sum, it) => sum + it.price, 0);
}

export function receiptTotal(e: Pick<ReceiptExpense, 'items' | 'tax' | 'tip'>): Cents {
  return receiptSubtotal(e) + e.tax + e.tip;
}

/**
 * Each person's share of a receipt: their items (shared items split evenly,
 * unclaimed items split by everyone), then tax and tip in proportion to what they ordered.
 */
export function receiptShares(e: Pick<ReceiptExpense, 'items' | 'tax' | 'tip'>, peopleIds: string[]): Record<string, Cents> {
  const sub: Record<string, Cents> = Object.fromEntries(peopleIds.map((id) => [id, 0]));
  for (const item of e.items) {
    const sharers = item.sharedBy.filter((id) => id in sub);
    const who = sharers.length ? sharers : peopleIds;
    splitEvenly(item.price, who.length).forEach((part, i) => add(sub, who[i], part));
  }
  const weights = peopleIds.map((id) => sub[id]);
  const tax = allocate(e.tax, weights);
  const tip = allocate(e.tip, weights);
  return Object.fromEntries(peopleIds.map((id, i) => [id, sub[id] + tax[i] + tip[i]]));
}

export function expenseEffect(e: Expense, peopleIds: string[]): ExpenseEffect {
  const paid: Record<string, Cents> = {};
  const owes: Record<string, Cents> = {};

  switch (e.kind) {
    case 'payment':
      // Paying someone back counts as money in from the payer and money out to the receiver.
      add(paid, e.from, e.amount);
      add(owes, e.to, e.amount);
      return { paid, owes, total: e.amount };

    case 'receipt': {
      const shares = receiptShares(e, peopleIds);
      const total = receiptTotal(e);
      add(paid, e.paidBy, total);
      for (const [id, amount] of Object.entries(shares)) if (amount) add(owes, id, amount);
      return { paid, owes, total };
    }

    case 'simple': {
      add(paid, e.paidBy, e.amount);
      const splits = e.splits.filter((s) => peopleIds.includes(s.personId));
      if (e.mode === 'exact') {
        for (const s of splits) add(owes, s.personId, s.value);
      } else {
        const included = e.mode === 'equal' ? splits.filter((s) => s.value > 0) : splits;
        const weights = e.mode === 'equal' ? included.map(() => 1) : included.map((s) => s.value);
        allocate(e.amount, weights).forEach((part, i) => add(owes, included[i].personId, part));
      }
      return { paid, owes, total: e.amount };
    }
  }
}

/** Net balance per person: positive = they're owed money, negative = they owe. Always sums to 0. */
export function computeBalances(group: Pick<Group, 'people' | 'expenses'>): Record<string, Cents> {
  const ids = group.people.map((p) => p.id);
  const bal: Record<string, Cents> = Object.fromEntries(ids.map((id) => [id, 0]));
  for (const e of group.expenses) {
    const { paid, owes } = expenseEffect(e, ids);
    for (const [id, v] of Object.entries(paid)) if (id in bal) bal[id] += v;
    for (const [id, v] of Object.entries(owes)) if (id in bal) bal[id] -= v;
  }
  return bal;
}

/**
 * The fewest-payments way to settle up (greedy: biggest debtor pays biggest creditor).
 * Produces at most n - 1 transfers.
 */
export function settleUp(balances: Record<string, Cents>): Transfer[] {
  const creditors = Object.entries(balances).filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
  const debtors = Object.entries(balances).filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  creditors.sort((a, b) => b.v - a.v || a.id.localeCompare(b.id));
  debtors.sort((a, b) => b.v - a.v || a.id.localeCompare(b.id));

  const transfers: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].v, creditors[j].v);
    if (amount > 0) transfers.push({ from: debtors[i].id, to: creditors[j].id, amount });
    debtors[i].v -= amount;
    creditors[j].v -= amount;
    if (debtors[i].v === 0) i++;
    if (creditors[j].v === 0) j++;
  }
  return transfers;
}

export function groupTotalSpent(group: Pick<Group, 'people' | 'expenses'>): Cents {
  const ids = group.people.map((p) => p.id);
  return group.expenses
    .filter((e) => e.kind !== 'payment')
    .reduce((sum, e) => sum + expenseEffect(e, ids).total, 0);
}
