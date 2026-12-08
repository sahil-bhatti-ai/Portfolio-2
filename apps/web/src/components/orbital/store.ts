'use client';

import { useSyncExternalStore } from 'react';

import type { OrbitalPayload } from '@/lib/orbital/types';

/**
 * One fetch of /api/orbital per page view, shared by every ground-station
 * widget (the welcome banner and the four corners), plus a shared clock.
 */
export type OrbitalState =
  { status: 'loading' } | { status: 'ready'; data: OrbitalPayload } | { status: 'error' };

const LOADING: OrbitalState = { status: 'loading' };
let state: OrbitalState = LOADING;
let requested = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function load() {
  if (requested) return;
  requested = true;
  fetch('/api/orbital', { cache: 'no-store' })
    .then((response) => {
      if (!response.ok) throw new Error(String(response.status));
      return response.json() as Promise<OrbitalPayload>;
    })
    .then((data) => {
      state = { status: 'ready', data };
    })
    .catch(() => {
      state = { status: 'error' };
    })
    .finally(emit);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  load();
  return () => listeners.delete(listener);
}

export function useOrbital(): OrbitalState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING,
  );
}

/* Shared clock: one interval for the whole page, ticking each second. */
let now = 0;
let timer: ReturnType<typeof setInterval> | null = null;
const clockListeners = new Set<() => void>();

function subscribeClock(listener: () => void) {
  clockListeners.add(listener);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      for (const l of clockListeners) l();
    }, 1000);
  }
  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/** Milliseconds since epoch, updated every second; 0 during prerender and hydration. */
export function useNow(): number {
  return useSyncExternalStore(
    subscribeClock,
    () => now,
    () => 0,
  );
}
