'use client';

import { useMemo, useState } from 'react';

import { setDone } from './actions';
import type { Item } from './parse';

export type WorldProps = { items: Item[]; done: string[]; blurbs: Record<string, string> };

/** Search, ticks and the random draw shared by the three rooms. */
export function useVault(items: Item[], initial: string[]) {
  const [done, setAll] = useState(() => new Set(initial));
  const [search, setSearch] = useState('');
  const [hide, setHide] = useState(false);
  const [picked, pick] = useState<Item | null>(null);
  const [error, setError] = useState('');

  const found = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter((i) => {
      if (hide && done.has(i.id)) return false;
      const text = [i.title, i.by, i.note, i.section, i.group, i.year, i.place]
        .join(' ')
        .toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [items, search, hide, done]);

  function mark(id: string, on: boolean) {
    setAll((old) => {
      const next = new Set(old);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }
  async function toggle(id: string) {
    const on = !done.has(id);
    mark(id, on);
    setError('');
    try {
      await setDone({ id, done: on });
    } catch {
      mark(id, !on);
      setError('That tick was not saved. Check your connection and sign-in.');
    }
  }
  function surprise(pool: Item[]) {
    const open = pool.filter((i) => !done.has(i.id) && i !== picked);
    if (open.length) pick(open[Math.floor(Math.random() * open.length)]!);
  }
  const finished = items.filter((i) => done.has(i.id)).length;
  return {
    done,
    search,
    setSearch,
    hide,
    setHide,
    picked,
    pick,
    error,
    found,
    toggle,
    surprise,
    finished,
  };
}

export function sections(items: Item[]): [string, Item[]][] {
  const map = new Map<string, Item[]>();
  for (const i of items) {
    const key = (i.group ?? '') + '\n' + i.section + '\n' + (i.medium ?? '');
    map.set(key, [...(map.get(key) ?? []), i]);
  }
  return [...map];
}
