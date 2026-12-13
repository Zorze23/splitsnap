import { useMemo, useState } from 'react';
import { expenseEffect } from '../lib/balances';
import { formatMoney, parseMoney } from '../lib/money';
import { newId } from '../lib/storage';
import type { Group, SimpleExpense, SplitMode } from '../lib/types';
import { Avatar, Modal, PeoplePicker } from './ui';

const MODES: { id: SplitMode; label: string; hint: string }[] = [
  { id: 'equal', label: 'Equally', hint: 'Same amount for everyone ticked' },
  { id: 'exact', label: 'Exact $', hint: 'Type each person’s part' },
  { id: 'shares', label: 'Shares', hint: '2 shares = pays double' },
];

export function ExpenseForm({ group, onClose, onSave }: {
  group: Group;
  onClose: () => void;
  onSave: (e: SimpleExpense) => void;
}) {
  const people = group.people;
  const [title, setTitle] = useState('');
  const [amountText, setAmountText] = useState('');
  const [paidBy, setPaidBy] = useState(people[0]?.id ?? '');
  const [mode, setMode] = useState<SplitMode>('equal');
  const [included, setIncluded] = useState<string[]>(people.map((p) => p.id));
  const [exact, setExact] = useState<Record<string, string>>({});
  const [shares, setShares] = useState<Record<string, number>>(Object.fromEntries(people.map((p) => [p.id, 1])));

  const amount = parseMoney(amountText);

  const draft = useMemo<SimpleExpense | null>(() => {
    if (amount === null || amount <= 0) return null;
    const splits =
      mode === 'equal'
        ? people.map((p) => ({ personId: p.id, value: included.includes(p.id) ? 1 : 0 }))
        : mode === 'exact'
          ? people.map((p) => ({ personId: p.id, value: parseMoney(exact[p.id] ?? '') ?? 0 }))
          : people.map((p) => ({ personId: p.id, value: shares[p.id] ?? 0 }));
    return { kind: 'simple', id: newId(), title: title.trim() || 'Something fun', amount, paidBy, mode, splits, date: new Date().toISOString() };
  }, [amount, mode, people, included, exact, shares, title, paidBy]);

  const assigned = draft?.mode === 'exact' ? draft.splits.reduce((s, x) => s + x.value, 0) : 0;
  const problem =
    !draft ? 'Enter an amount' :
    mode === 'equal' && included.length === 0 ? 'Tick at least one person' :
    mode === 'shares' && Object.values(shares).every((v) => !v) ? 'Give someone a share' :
    mode === 'exact' && assigned !== draft.amount
      ? assigned < draft.amount ? `${formatMoney(draft.amount - assigned, group.currency)} still unassigned` : `That’s ${formatMoney(assigned - draft.amount, group.currency)} too much`
      : null;

  const preview: Record<string, number> = draft && !problem ? expenseEffect(draft, people.map((p) => p.id)).owes : {};

  return (
    <Modal
      title="Add an expense"
      onClose={onClose}
      footer={
        <button className="btn primary wide" disabled={!!problem} onClick={() => draft && onSave(draft)}>
          {problem ?? 'Save expense 💸'}
        </button>
      }
    >
      <div className="row">
        <label className="field grow">
          <span>What was it?</span>
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Groceries, Uber, concert tickets…" maxLength={50} />
        </label>
        <label className="field amount">
          <span>Amount</span>
          <input inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value)} placeholder="0.00" />
        </label>
      </div>

      <div className="field">
        <span>Who paid?</span>
        <PeoplePicker people={people} selected={[paidBy]} onChange={(ids) => setPaidBy(ids[0])} multi={false} />
      </div>

      <div className="field">
        <span>How should we split it?</span>
        <div className="segmented">
          {MODES.map((m) => (
            <button key={m.id} type="button" className={mode === m.id ? 'on' : ''} onClick={() => setMode(m.id)}>{m.label}</button>
          ))}
        </div>
        <span className="muted small">{MODES.find((m) => m.id === mode)?.hint}</span>
      </div>

      {mode === 'equal' && <PeoplePicker people={people} selected={included} onChange={setIncluded} everyone />}

      {mode !== 'equal' && (
        <div className="split-rows">
          {people.map((p) => (
            <div key={p.id} className="split-row">
              <Avatar person={p} size={26} />
              <span className="grow">{p.name}</span>
              {mode === 'exact' ? (
                <input className="amount-input" inputMode="decimal" placeholder="0.00" value={exact[p.id] ?? ''}
                  onChange={(e) => setExact({ ...exact, [p.id]: e.target.value })} />
              ) : (
                <span className="stepper">
                  <button type="button" onClick={() => setShares({ ...shares, [p.id]: Math.max(0, (shares[p.id] ?? 0) - 1) })}>−</button>
                  <b>{shares[p.id] ?? 0}</b>
                  <button type="button" onClick={() => setShares({ ...shares, [p.id]: (shares[p.id] ?? 0) + 1 })}>＋</button>
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {!problem && (
        <div className="preview">
          {people.filter((p) => preview[p.id]).map((p) => (
            <span key={p.id} className="preview-item"><Avatar person={p} size={18} /> {formatMoney(preview[p.id], group.currency)}</span>
          ))}
        </div>
      )}
    </Modal>
  );
}
