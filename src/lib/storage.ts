import type { Group } from './types';

const KEY = 'splitsnap.groups.v1';

export function loadGroups(): Group[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as Group[]) : [];
  } catch {
    return [];
  }
}

export function saveGroups(groups: Group[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(groups));
  } catch {
    // Private mode or storage full: the app still works for this visit.
  }
}

export function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
}

export const PERSON_COLORS = ['#ef6c57', '#3d9be9', '#f4b63f', '#7c5cd6', '#2fb58a', '#ec6fa3', '#4bc0c8', '#9a7b4f', '#5b6ee1', '#e07b39'];
