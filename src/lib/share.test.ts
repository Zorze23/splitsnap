import { describe, expect, it } from 'vitest';
import { decodeGroup, encodeGroup, groupDataFromHash, shareUrl } from './share';
import type { Group } from './types';

const g: Group = {
  id: 'g1',
  name: 'Ski trip ⛷️',
  emoji: '🏔️',
  currency: 'CAD',
  people: [
    { id: 'a', name: 'Zoë', color: '#f00' },
    { id: 'b', name: 'Ben', color: '#0f0' },
  ],
  expenses: [
    { kind: 'simple', id: 'e1', title: 'Lift tickets', amount: 25000, paidBy: 'a', mode: 'equal', date: '2026-01-02',
      splits: [{ personId: 'a', value: 1 }, { personId: 'b', value: 1 }] },
  ],
  createdAt: '2026-01-01',
  updatedAt: '2026-01-02',
};

describe('share links', () => {
  it('round-trips a group, emoji and accents included', async () => {
    expect(await decodeGroup(await encodeGroup(g))).toEqual(g);
  });

  it('produces URL-safe links', async () => {
    const url = await shareUrl(g, 'https://example.com/splitsnap/#old');
    expect(url.startsWith('https://example.com/splitsnap/#g=')).toBe(true);
    const data = groupDataFromHash(new URL(url).hash);
    expect(data).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(await decodeGroup(data!)).toEqual(g);
  });

  it('rejects links that are not groups', async () => {
    await expect(decodeGroup('not-a-group')).rejects.toThrow();
  });
});
