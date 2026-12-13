import { useEffect, useMemo, useRef, useState } from 'react';
import { receiptShares } from '../lib/balances';
import { centsToInput, formatMoney, parseMoney } from '../lib/money';
import { readReceiptText } from '../lib/ocr';
import { parseReceiptText } from '../lib/receipt';
import { SAMPLE_RECEIPT } from '../lib/sample';
import { newId } from '../lib/storage';
import type { Group, ReceiptExpense } from '../lib/types';
import { Avatar, Modal, PeoplePicker } from './ui';

interface DraftItem {
  id: string;
  name: string;
  priceText: string;
  sharedBy: string[];
}

const SCAN_JOKES = [
  'Squinting at your receipt…',
  'Deciphering the cashier’s printer…',
  'Counting every last cent…',
  'Arguing with the tax line…',
  'Pretending to understand “MISC 2”…',
];

type Step = 'pick' | 'scanning' | 'edit';

export function ReceiptFlow({ group, onClose, onSave }: {
  group: Group;
  onClose: () => void;
  onSave: (e: ReceiptExpense) => void;
}) {
  const people = group.people;
  const [step, setStep] = useState<Step>('pick');
  const [progress, setProgress] = useState(0);
  const [joke, setJoke] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('Dinner');
  const [paidBy, setPaidBy] = useState(people[0]?.id ?? '');
  const [items, setItems] = useState<DraftItem[]>([]);
  const [taxText, setTaxText] = useState('0.00');
  const [tipText, setTipText] = useState('0.00');
  const [warnings, setWarnings] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step !== 'scanning') return;
    const t = setInterval(() => setJoke((j) => (j + 1) % SCAN_JOKES.length), 1800);
    return () => clearInterval(t);
  }, [step]);

  const loadText = (text: string) => {
    const r = parseReceiptText(text);
    const firstLine = text.split(/\r?\n/).map((l) => l.trim()).find((l) => /[a-z]{3}/i.test(l));
    if (firstLine && firstLine.length <= 32) setTitle(firstLine.replace(/\b\w+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase()));
    setItems(r.items.map((it) => ({ id: newId(), name: it.name, priceText: centsToInput(it.price), sharedBy: [] })));
    setTaxText(centsToInput(r.tax));
    setTipText(centsToInput(r.tip));
    setWarnings(r.warnings);
    setStep('edit');
  };

  const scan = async (file: File) => {
    setError(null);
    setStep('scanning');
    setProgress(0);
    try {
      const text = await readReceiptText(file, (p, status) => {
        if (status.startsWith('recognizing')) setProgress(0.2 + p * 0.8);
        else setProgress((x) => Math.max(x, Math.min(0.2, p * 0.2)));
      });
      loadText(text);
    } catch (err) {
      console.error(err);
      setError('The scanner tripped over its own shoelaces. You can type the items in instead.');
      setStep('pick');
    }
  };

  const parsed = useMemo(() => {
    const valid = items.map((it) => ({ ...it, price: parseMoney(it.priceText) }));
    return {
      items: valid,
      bad: valid.some((it) => it.price === null),
      tax: parseMoney(taxText),
      tip: parseMoney(tipText),
    };
  }, [items, taxText, tipText]);

  const receipt: Omit<ReceiptExpense, 'id' | 'date'> | null =
    parsed.bad || parsed.tax === null || parsed.tip === null || items.length === 0
      ? null
      : {
          kind: 'receipt',
          title: title.trim() || 'Receipt',
          paidBy,
          items: parsed.items.map((it) => ({ id: it.id, name: it.name.trim() || 'Mystery item', price: it.price ?? 0, sharedBy: it.sharedBy })),
          tax: parsed.tax,
          tip: parsed.tip,
        };

  const subtotal = parsed.items.reduce((s, it) => s + (it.price ?? 0), 0);
  const shares: Record<string, number> = receipt ? receiptShares(receipt, people.map((p) => p.id)) : {};
  const unclaimed = items.filter((it) => it.sharedBy.length === 0).length;

  const update = (id: string, patch: Partial<DraftItem>) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  if (step === 'pick' || step === 'scanning') {
    return (
      <Modal title="Split a receipt" onClose={onClose}>
        {step === 'pick' ? (
          <div className="pick">
            {error && <div className="note warn">{error}</div>}
            <button className="btn primary big wide" onClick={() => fileRef.current?.click()}>📸 Snap or choose a photo</button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void scan(f); e.target.value = ''; }} />
            <button className="btn wide" onClick={() => { setItems([{ id: newId(), name: '', priceText: '', sharedBy: [] }]); setStep('edit'); }}>
              ⌨️ I’ll type the items myself
            </button>
            <button className="btn ghost wide" onClick={() => loadText(SAMPLE_RECEIPT)}>🧪 No receipt handy? Try a sample one</button>
            <p className="muted small center">Your photo never leaves your phone. The reading happens right in your browser.</p>
          </div>
        ) : (
          <div className="scanning">
            <div className="scan-emoji">🧾</div>
            <p><b>{SCAN_JOKES[joke]}</b></p>
            <div className="progress"><div style={{ width: `${Math.round(progress * 100)}%` }} /></div>
            <p className="muted small">The first scan downloads the reader (about 10 MB), so give it a moment.</p>
          </div>
        )}
      </Modal>
    );
  }

  return (
    <Modal
      title="Who had what?"
      onClose={onClose}
      footer={
        <button className="btn primary wide" disabled={!receipt}
          onClick={() => receipt && onSave({ ...receipt, id: newId(), date: new Date().toISOString() })}>
          {receipt ? `Save · ${formatMoney(subtotal + (parsed.tax ?? 0) + (parsed.tip ?? 0), group.currency)} 🎉` : 'Fix the red prices first'}
        </button>
      }
    >
      <div className="row">
        <label className="field grow">
          <span>Name it</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} />
        </label>
      </div>
      <div className="field">
        <span>Who paid the bill?</span>
        <PeoplePicker people={people} selected={[paidBy]} onChange={(ids) => setPaidBy(ids[0])} multi={false} />
      </div>

      {warnings.map((w) => <div key={w} className="note warn">🤔 {w}</div>)}

      <div className="field">
        <span>Items <span className="muted">· tap the people who shared each one</span></span>
      </div>
      <div className="items">
        {items.map((it) => {
          const bad = parseMoney(it.priceText) === null;
          return (
            <div key={it.id} className={`item ${it.sharedBy.length ? '' : 'unclaimed'}`}>
              <div className="row">
                <input className="grow" value={it.name} placeholder="Item name" onChange={(e) => update(it.id, { name: e.target.value })} />
                <input className={`amount-input ${bad ? 'bad' : ''}`} inputMode="decimal" value={it.priceText} placeholder="0.00"
                  onChange={(e) => update(it.id, { priceText: e.target.value })} />
                <button className="icon-btn" aria-label="Remove item" onClick={() => setItems(items.filter((x) => x.id !== it.id))}>🗑️</button>
              </div>
              <PeoplePicker people={people} selected={it.sharedBy} onChange={(ids) => update(it.id, { sharedBy: ids })} everyone />
            </div>
          );
        })}
        <button className="btn ghost wide" onClick={() => setItems([...items, { id: newId(), name: '', priceText: '', sharedBy: [] }])}>＋ Add an item</button>
        {unclaimed > 0 && <p className="muted small">Unclaimed items ({unclaimed}) get split between everyone.</p>}
      </div>

      <div className="totals">
        <div><span>Subtotal</span><b>{formatMoney(subtotal, group.currency)}</b></div>
        <label><span>Tax</span><input className={`amount-input ${parsed.tax === null ? 'bad' : ''}`} inputMode="decimal" value={taxText} onChange={(e) => setTaxText(e.target.value)} /></label>
        <label>
          <span>Tip</span>
          <span className="tip-row">
            {[0, 15, 18, 20].map((pct) => (
              <button key={pct} type="button" className="chip small" onClick={() => setTipText(centsToInput(Math.round((subtotal * pct) / 100)))}>{pct}%</button>
            ))}
            <input className={`amount-input ${parsed.tip === null ? 'bad' : ''}`} inputMode="decimal" value={tipText} onChange={(e) => setTipText(e.target.value)} />
          </span>
        </label>
      </div>

      {receipt && (
        <div className="field">
          <span>So everyone’s share is…</span>
          <div className="split-rows">
            {people.map((p) => (
              <div key={p.id} className="split-row">
                <Avatar person={p} size={26} />
                <span className="grow">{p.name}{p.id === paidBy && <span className="muted small"> · paid the bill</span>}</span>
                <b>{formatMoney(shares[p.id] ?? 0, group.currency)}</b>
              </div>
            ))}
          </div>
          <p className="muted small">Tax and tip are split in proportion to what each person ordered.</p>
        </div>
      )}
    </Modal>
  );
}
