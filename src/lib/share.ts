import type { Group } from './types';

// Groups are shared by putting the whole group, compressed, into the link itself.
// No server, no accounts: whoever has the link has the group.

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export async function encodeGroup(group: Group): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(group));
  return toBase64Url(await pipe(json, new CompressionStream('deflate-raw')));
}

export async function decodeGroup(data: string): Promise<Group> {
  const json = await pipe(fromBase64Url(data), new DecompressionStream('deflate-raw'));
  const g = JSON.parse(new TextDecoder().decode(json)) as Group;
  if (!g || typeof g.id !== 'string' || !Array.isArray(g.people) || !Array.isArray(g.expenses)) {
    throw new Error('That link does not contain a SplitSnap group.');
  }
  return g;
}

export async function shareUrl(group: Group, base: string): Promise<string> {
  return `${base.split('#')[0]}#g=${await encodeGroup(group)}`;
}

export function groupDataFromHash(hash: string): string | null {
  const m = /[#&]g=([A-Za-z0-9_-]+)/.exec(hash);
  return m ? m[1] : null;
}
