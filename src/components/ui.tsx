import { useEffect, type ReactNode } from 'react';
import type { Person } from '../lib/types';

export function Avatar({ person, size = 32 }: { person: Person; size?: number }) {
  return (
    <span
      className="avatar"
      style={{ background: person.color, width: size, height: size, fontSize: size * 0.42 }}
      title={person.name}
      aria-hidden="true"
    >
      {person.name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}

export function Modal({ title, onClose, children, footer }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>
  );
}

/** A row of tappable people. `multi` toggles several; otherwise picks exactly one. */
export function PeoplePicker({ people, selected, onChange, multi = true, everyone = false }: {
  people: Person[];
  selected: string[];
  onChange: (ids: string[]) => void;
  multi?: boolean;
  everyone?: boolean;
}) {
  const all = people.length > 0 && people.every((p) => selected.includes(p.id));
  return (
    <div className="chips">
      {everyone && multi && (
        <button
          type="button"
          className={`chip ${all ? 'on' : ''}`}
          onClick={() => onChange(all ? [] : people.map((p) => p.id))}
        >
          👥 Everyone
        </button>
      )}
      {people.map((p) => {
        const on = selected.includes(p.id);
        return (
          <button
            type="button"
            key={p.id}
            className={`chip ${on ? 'on' : ''}`}
            style={on ? { background: p.color, borderColor: p.color } : undefined}
            onClick={() =>
              onChange(multi ? (on ? selected.filter((id) => id !== p.id) : [...selected, p.id]) : [p.id])
            }
          >
            <Avatar person={p} size={20} /> {p.name}
          </button>
        );
      })}
    </div>
  );
}

export function Empty({ emoji, children }: { emoji: string; children: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-emoji">{emoji}</div>
      <div>{children}</div>
    </div>
  );
}
