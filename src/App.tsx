import { useCallback, useEffect, useRef, useState } from 'react';
import { GroupView } from './components/GroupView';
import { Home } from './components/Home';
import { decodeGroup, groupDataFromHash } from './lib/share';
import { loadGroups, saveGroups } from './lib/storage';
import type { Group } from './lib/types';

export default function App() {
  const [groups, setGroups] = useState<Group[]>(() => loadGroups());
  const [openId, setOpenId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 3200);
  }, []);

  useEffect(() => saveGroups(groups), [groups]);

  // Opening a share link (#g=...) imports that group.
  useEffect(() => {
    const data = groupDataFromHash(window.location.hash);
    if (!data) return;
    history.replaceState(null, '', window.location.pathname + window.location.search);
    decodeGroup(data)
      .then((g) => {
        setGroups((prev) => [g, ...prev.filter((x) => x.id !== g.id)]);
        setOpenId(g.id);
        toast(`Opened “${g.name}” from your link 🎉`);
      })
      .catch(() => toast('Hmm, that link looks broken 🤔'));
  }, [toast]);

  const open = groups.find((g) => g.id === openId) ?? null;

  const update = (g: Group) =>
    setGroups((prev) => prev.map((x) => (x.id === g.id ? { ...g, updatedAt: new Date().toISOString() } : x)));

  return (
    <>
      {open ? (
        <GroupView
          group={open}
          onChange={update}
          onBack={() => setOpenId(null)}
          onDelete={() => { setGroups((prev) => prev.filter((g) => g.id !== open.id)); setOpenId(null); toast('Group deleted. Fresh start!'); }}
          toast={toast}
        />
      ) : (
        <Home
          groups={groups}
          onOpen={setOpenId}
          onCreate={(g) => { setGroups((prev) => [g, ...prev]); setOpenId(g.id); toast(`“${g.name}” is ready. Let the splitting begin!`); }}
        />
      )}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
      <footer className="site-foot">
        Made with ☕ by Jorge Guetchom Talom · <a href="https://zorze23.github.io/ZorzePortfolio/" target="_blank" rel="noopener">see more of my stuff</a>
      </footer>
    </>
  );
}
