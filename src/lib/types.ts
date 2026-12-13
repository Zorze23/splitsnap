// All money is stored as integer cents so we never lose a penny to floating point.
export type Cents = number;

export interface Person {
  id: string;
  name: string;
  color: string;
}

/** How a simple expense is divided. */
export type SplitMode = 'equal' | 'exact' | 'shares';

export interface Split {
  personId: string;
  /** equal: 1 = included · exact: cents · shares: weight (e.g. 2 = double share) */
  value: number;
}

export interface SimpleExpense {
  kind: 'simple';
  id: string;
  title: string;
  amount: Cents;
  paidBy: string;
  mode: SplitMode;
  splits: Split[];
  date: string;
}

export interface ReceiptItem {
  id: string;
  name: string;
  price: Cents;
  /** Who shared this item. Empty = nobody claimed it, so everyone splits it. */
  sharedBy: string[];
}

export interface ReceiptExpense {
  kind: 'receipt';
  id: string;
  title: string;
  paidBy: string;
  items: ReceiptItem[];
  tax: Cents;
  tip: Cents;
  date: string;
}

/** Someone paying someone back. */
export interface Payment {
  kind: 'payment';
  id: string;
  from: string;
  to: string;
  amount: Cents;
  date: string;
}

export type Expense = SimpleExpense | ReceiptExpense | Payment;

export interface Group {
  id: string;
  name: string;
  emoji: string;
  currency: string;
  people: Person[];
  expenses: Expense[];
  createdAt: string;
  updatedAt: string;
}

export interface Transfer {
  from: string;
  to: string;
  amount: Cents;
}
