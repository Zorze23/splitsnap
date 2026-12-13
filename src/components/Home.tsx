import { useState } from 'react';
import { computeBalances, groupTotalSpent } from '../lib/balances';
import { formatMoney } from '../lib/money';
import { newId, PERSON_COLORS } from '../lib/storage';
import type { Group } from '../lib/types';
import { Avatar, Empty, Modal } from './ui';

const EMOJIS = ['🍕', '🍻', '🌮', '🏖️', '🏔️', '🏠', '🚗', '✈️', '🎉', '🛒'];

export function Home({ groups, onOpen, onCreate }: {
  groups: Group[];
  onOpen: (id: string) => void;
  onCreate: (g: Group) => void;
}) {
  const [creating, setCreating] = useState(false);

  return (
    <main className="page">
      <section className="hero">
        <div className="logo">SplitSnap <span aria-hidden="true">📸</span></div>
        <p className="tagline">Snap the receipt. Split the bill. Stay friends.</p>
        <button className="btn primary big" onClick={() => setCreating(true)}>＋ Start a group</button>
      </section>

      {groups.length === 0 ? (
        <Empty emoji="🧾">
          No groups yet. Dinner with friends? Road trip? Roommates who “forget” to pay for toilet paper?
          <br />Start a group and let the math be someone else’s problem.
        </Empty>
      ) : (
        <section className="list">
          <h3 className="section-title">Your groups</h3>
          {groups.map((g) => {
            const owed = Object.values(computeBalances(g)).filter((v) => v > 0).reduce((a, b) => a + b, 0);
            return (
              <button key={g.id} className="card group-card" onClick={() => onOpen(g.id)}>
                <span className="group-emoji">{g.emoji}</span>
                <span className="grow">
                  <strong>{g.name}</strong>
                  <span className="muted small">
                    {g.people.length} people · {formatMoney(groupTotalSpent(g), g.currency)} spent
                  </span>
                  <span className="avatars">{g.people.slice(0, 6).map((p) => <Avatar key={p.id} person={p} size={22} />)}</span>
                </span>
                <span className={`pill ${owed ? 'warn' : 'ok'}`}>{owed ? `${formatMoney(owed, g.currency)} to settle` : 'All square ✓'}</span>
              </button>
            );
          })}
        </section>
      )}

      <section className="how">
        <h3 className="section-title">How it works</h3>
        <ol>
          <li><b>Make a group</b> and add your friends (no sign-ups, promise).</li>
          <li><b>Snap a receipt</b>. SplitSnap reads the items right in your browser.</li>
          <li><b>Tap who had what.</b> Tax and tip get split fairly, down to the penny.</li>
          <li><b>Send the link</b> to the group chat. Everyone sees who owes whom.</li>
        </ol>
      </section>

      {creating && <NewGroup onClose={() => setCreating(false)} onCreate={(g) => { setCreating(false); onCreate(g); }} />}
    </main>
  );
}

function NewGroup({ onClose, onCreate }: { onClose: () => void; onCreate: (g: Group) => void }) {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [names, setNames] = useState<string[]>([]);
  const [draft, setDraft] = useState('');

  const addName = () => {
    const n = draft.trim();
    if (n && !names.some((x) => x.toLowerCase() === n.toLowerCase())) setNames([...names, n]);
    setDraft('');
  };
  const ready = name.trim() !== '' && names.length >= 2;

  const create = () => {
    const now = new Date().toISOString();
    onCreate({
      id: newId(),
      name: name.trim(),
      emoji,
      currency: 'CAD',
      people: names.map((n, i) => ({ id: newId(), name: n, color: PERSON_COLORS[i % PERSON_COLORS.length] })),
      expenses: [],
      createdAt: now,
      updatedAt: now,
    });
  };

  return (
    <Modal
      title="New group"
      onClose={onClose}
      footer={
        <button className="btn primary wide" disabled={!ready} onClick={create}>
          {ready ? 'Create group 🎉' : names.length < 2 ? 'Add at least 2 people' : 'Give it a name'}
        </button>
      }
    >
      <label className="field">
        <span>What’s the occasion?</span>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Taco Tuesday, Montreal trip…" maxLength={40} />
      </label>
      <div className="field">
        <span>Pick a vibe</span>
        <div className="chips">
          {EMOJIS.map((e) => (
            <button key={e} type="button" className={`chip emoji ${emoji === e ? 'on' : ''}`} onClick={() => setEmoji(e)}>{e}</button>
          ))}
        </div>
      </div>
      <div className="field">
        <span>Who’s in? <span className="muted">(include yourself)</span></span>
        <div className="row">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addName(); } }}
            placeholder="Type a name, press Enter"
            maxLength={24}
          />
          <button type="button" className="btn" onClick={addName} disabled={!draft.trim()}>Add</button>
        </div>
        <div className="chips">
          {names.map((n, i) => (
            <span key={n} className="chip on" style={{ background: PERSON_COLORS[i % PERSON_COLORS.length], borderColor: 'transparent' }}>
              {n}
              <button type="button" className="chip-x" aria-label={`Remove ${n}`} onClick={() => setNames(names.filter((x) => x !== n))}>×</button>
            </span>
          ))}
        </div>
      </div>
    </Modal>
  );
}
