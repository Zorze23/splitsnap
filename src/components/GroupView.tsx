import { useMemo, useState } from 'react';
import { computeBalances, expenseEffect, groupTotalSpent, settleUp } from '../lib/balances';
import { formatMoney } from '../lib/money';
import { shareUrl } from '../lib/share';
import { newId, PERSON_COLORS } from '../lib/storage';
import type { Expense, Group, Person } from '../lib/types';
import { ExpenseForm } from './ExpenseForm';
import { ReceiptFlow } from './ReceiptFlow';
import { Avatar, Empty, Modal } from './ui';

type Sheet = null | 'expense' | 'receipt' | 'person' | 'menu' | { detail: Expense };

export function GroupView({ group, onChange, onBack, onDelete, toast }: {
  group: Group;
  onChange: (g: Group) => void;
  onBack: () => void;
  onDelete: () => void;
  toast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'expenses' | 'balances'>('expenses');
  const [sheet, setSheet] = useState<Sheet>(null);
  const byId = useMemo(() => Object.fromEntries(group.people.map((p) => [p.id, p])), [group.people]);
  const name = (id: string) => byId[id]?.name ?? 'Someone';
  const money = (c: number) => formatMoney(c, group.currency);

  const balances = useMemo(() => computeBalances(group), [group]);
  const transfers = useMemo(() => settleUp(balances), [balances]);
  const spent = groupTotalSpent(group);

  const addExpense = (e: Expense, msg: string) => {
    onChange({ ...group, expenses: [...group.expenses, e] });
    setSheet(null);
    toast(msg);
  };

  const share = async () => {
    const url = await shareUrl(group, window.location.href);
    try {
      if (navigator.share) {
        await navigator.share({ title: `${group.emoji} ${group.name} on SplitSnap`, text: 'Here’s who owes whom 👀', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast('Link copied! Drop it in the group chat 📨');
    } catch {
      window.prompt('Copy this link and send it to your friends:', url);
    }
  };

  const sorted = [...group.expenses].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <main className="page">
      <header className="topbar">
        <button className="icon-btn" onClick={onBack} aria-label="Back to groups">←</button>
        <div className="grow title">
          <span className="group-emoji small">{group.emoji}</span> {group.name}
        </div>
        <button className="btn small" onClick={share}>🔗 Share</button>
        <button className="icon-btn" onClick={() => setSheet('menu')} aria-label="More">⋯</button>
      </header>

      <section className="summary card">
        <div>
          <div className="muted small">Total spent</div>
          <div className="big-number">{money(spent)}</div>
        </div>
        <div className="avatars">
          {group.people.map((p) => <Avatar key={p.id} person={p} size={30} />)}
          <button className="avatar add" onClick={() => setSheet('person')} aria-label="Add a person">＋</button>
        </div>
      </section>

      <div className="actions">
        <button className="btn primary big grow" onClick={() => setSheet('receipt')}>📸 Split a receipt</button>
        <button className="btn big" onClick={() => setSheet('expense')}>＋ Expense</button>
      </div>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'expenses'} className={tab === 'expenses' ? 'on' : ''} onClick={() => setTab('expenses')}>
          Expenses <span className="count">{group.expenses.length}</span>
        </button>
        <button role="tab" aria-selected={tab === 'balances'} className={tab === 'balances' ? 'on' : ''} onClick={() => setTab('balances')}>
          Balances {transfers.length > 0 && <span className="count warn">{transfers.length}</span>}
        </button>
      </div>

      {tab === 'expenses' ? (
        sorted.length === 0 ? (
          <Empty emoji="🧐">Nothing here yet. Suspiciously frugal.<br />Split a receipt or add an expense to get started.</Empty>
        ) : (
          <section className="list">
            {sorted.map((e) => {
              const total = expenseEffect(e, group.people.map((p) => p.id)).total;
              return (
                <button key={e.id} className="card expense" onClick={() => setSheet({ detail: e })}>
                  <span className="expense-icon">{e.kind === 'receipt' ? '🧾' : e.kind === 'payment' ? '🤝' : '💸'}</span>
                  <span className="grow">
                    <strong>{e.kind === 'payment' ? `${name(e.from)} paid ${name(e.to)} back` : e.title}</strong>
                    <span className="muted small">
                      {e.kind === 'payment' ? 'Settled up' : `${name(e.paidBy)} paid`} · {new Date(e.date).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}
                    </span>
                  </span>
                  <b>{money(total)}</b>
                </button>
              );
            })}
          </section>
        )
      ) : (
        <section className="list">
          {group.people.map((p) => {
            const v = balances[p.id] ?? 0;
            return (
              <div key={p.id} className="card balance">
                <Avatar person={p} />
                <span className="grow"><strong>{p.name}</strong></span>
                <span className={v > 0 ? 'pos' : v < 0 ? 'neg' : 'muted'}>
                  {v > 0 ? `gets back ${money(v)}` : v < 0 ? `owes ${money(-v)}` : 'all square'}
                </span>
              </div>
            );
          })}
          <h3 className="section-title">Settle up</h3>
          {transfers.length === 0 ? (
            <Empty emoji="🎉">Everyone’s square! Friendships: intact.</Empty>
          ) : (
            transfers.map((t) => (
              <div key={`${t.from}-${t.to}`} className="card transfer">
                <Avatar person={byId[t.from]} size={28} />
                <span className="grow"><b>{name(t.from)}</b> pays <b>{name(t.to)}</b></span>
                <b>{money(t.amount)}</b>
                <button className="btn small" onClick={() =>
                  addExpense({ kind: 'payment', id: newId(), from: t.from, to: t.to, amount: t.amount, date: new Date().toISOString() },
                    `${name(t.from)} paid up. Look at you, being responsible ✨`)}>
                  Mark paid
                </button>
              </div>
            ))
          )}
          <p className="muted small center">Settled in the fewest payments possible. You’re welcome.</p>
        </section>
      )}

      {sheet === 'expense' && <ExpenseForm group={group} onClose={() => setSheet(null)} onSave={(e) => addExpense(e, 'Expense added 💸')} />}
      {sheet === 'receipt' && <ReceiptFlow group={group} onClose={() => setSheet(null)} onSave={(e) => addExpense(e, 'Receipt split! No awkward math required 🧾')} />}
      {sheet === 'person' && <AddPerson group={group} onClose={() => setSheet(null)} onAdd={(p) => { onChange({ ...group, people: [...group.people, p] }); setSheet(null); toast(`Welcome, ${p.name}! 👋`); }} />}
      {sheet === 'menu' && (
        <Modal title="Group options" onClose={() => setSheet(null)}>
          <p className="muted small">Share links are snapshots. After adding new expenses, share again so everyone sees the latest.</p>
          <button className="btn danger wide" onClick={() => { if (window.confirm(`Delete “${group.name}” from this device? This can’t be undone.`)) onDelete(); }}>
            🗑️ Delete this group
          </button>
        </Modal>
      )}
      {sheet && typeof sheet === 'object' && (
        <ExpenseDetail
          group={group}
          expense={sheet.detail}
          onClose={() => setSheet(null)}
          onDelete={() => {
            onChange({ ...group, expenses: group.expenses.filter((x) => x.id !== sheet.detail.id) });
            setSheet(null);
            toast('Poof. Like it never happened.');
          }}
        />
      )}
    </main>
  );
}

function AddPerson({ group, onClose, onAdd }: { group: Group; onClose: () => void; onAdd: (p: Person) => void }) {
  const [n, setN] = useState('');
  const taken = group.people.some((p) => p.name.toLowerCase() === n.trim().toLowerCase());
  return (
    <Modal title="Add a person" onClose={onClose} footer={
      <button className="btn primary wide" disabled={!n.trim() || taken}
        onClick={() => onAdd({ id: newId(), name: n.trim(), color: PERSON_COLORS[group.people.length % PERSON_COLORS.length] })}>
        {taken ? 'Someone already has that name' : 'Add them'}
      </button>
    }>
      <label className="field"><span>Name</span><input autoFocus value={n} maxLength={24} onChange={(e) => setN(e.target.value)} /></label>
    </Modal>
  );
}

function ExpenseDetail({ group, expense, onClose, onDelete }: { group: Group; expense: Expense; onClose: () => void; onDelete: () => void }) {
  const ids = group.people.map((p) => p.id);
  const { owes, total } = expenseEffect(expense, ids);
  const money = (c: number) => formatMoney(c, group.currency);
  const person = (id: string) => group.people.find((p) => p.id === id);
  const title = expense.kind === 'payment' ? 'Payment' : expense.title;

  return (
    <Modal title={title} onClose={onClose} footer={
      <button className="btn danger wide" onClick={() => { if (window.confirm('Delete this? It’ll be like it never happened.')) onDelete(); }}>Delete</button>
    }>
      <div className="big-number center">{money(total)}</div>
      {expense.kind === 'payment' ? (
        <p className="center">{person(expense.from)?.name} paid {person(expense.to)?.name} back.</p>
      ) : (
        <>
          <p className="center muted">Paid by {person(expense.paidBy)?.name}</p>
          {expense.kind === 'receipt' && (
            <div className="split-rows">
              {expense.items.map((it) => (
                <div key={it.id} className="split-row">
                  <span className="grow">{it.name}</span>
                  <span className="avatars">{(it.sharedBy.length ? it.sharedBy : ids).map((id) => { const p = person(id); return p ? <Avatar key={id} person={p} size={18} /> : null; })}</span>
                  <b>{money(it.price)}</b>
                </div>
              ))}
              {expense.tax !== 0 && <div className="split-row"><span className="grow muted">Tax</span><b>{money(expense.tax)}</b></div>}
              {expense.tip !== 0 && <div className="split-row"><span className="grow muted">Tip</span><b>{money(expense.tip)}</b></div>}
            </div>
          )}
          <h3 className="section-title">Everyone’s share</h3>
          <div className="split-rows">
            {group.people.filter((p) => owes[p.id]).map((p) => (
              <div key={p.id} className="split-row"><Avatar person={p} size={24} /><span className="grow">{p.name}</span><b>{money(owes[p.id])}</b></div>
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}
