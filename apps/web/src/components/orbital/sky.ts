'use client';

import { useMemo } from 'react';

import { findPasses, fixAt, track, type Fix, type Pass, type Tracked } from '@/lib/orbital/orbit';
import { ISS_NORAD, type OrbitalPayload } from '@/lib/orbital/types';

const HOUR = 3_600_000;
const MIN_PASS_ELEVATION = 10;

export type IssView = {
  fix: Fix;
  inclination: number;
  /** The pass in progress, if the ISS is above the visitor's horizon now. */
  current: Pass | null;
  last: Pass | null;
  next: Pass | null;
};

export function useTracked(data: OrbitalPayload | null): Tracked[] {
  return useMemo(
    () => (data?.tles ?? []).map(track).filter((t): t is Tracked => t !== null),
    [data],
  );
}

/** Passes over the visitor for the ISS, recomputed every 10 minutes of page life. */
export function useIssPasses(
  iss: Tracked | undefined,
  observer: { lat: number; lon: number },
  now: number,
): Pass[] {
  const bucket = now ? Math.floor(now / (10 * 60_000)) : 0;
  return useMemo(() => {
    if (!iss || !bucket) return [];
    const at = bucket * 10 * 60_000;
    return findPasses(iss.satrec, observer, new Date(at - 24 * HOUR), new Date(at + 36 * HOUR));
  }, [iss, observer, bucket]);
}

export function issView(
  iss: Tracked | undefined,
  observer: { lat: number; lon: number },
  passes: Pass[],
  now: number,
): IssView | null {
  if (!iss || !now) return null;
  const fix = fixAt(iss.satrec, observer, new Date(now));
  if (!fix) return null;
  const current =
    fix.elevation > 0
      ? (passes.find((p) => p.rise.getTime() <= now && p.set.getTime() >= now) ?? null)
      : null;
  // Grazing passes (a degree or two above the horizon) are not worth reporting.
  const worth = (p: Pass) => p.maxElevation >= MIN_PASS_ELEVATION;
  const last = [...passes].reverse().find((p) => p.set.getTime() < now && worth(p)) ?? null;
  const next = passes.find((p) => p.rise.getTime() > now && worth(p)) ?? null;
  return { fix, inclination: iss.satrec.inclo * (180 / Math.PI), current, last, next };
}

export function findIss(tracked: Tracked[]): Tracked | undefined {
  return tracked.find((t) => t.tle.norad === ISS_NORAD);
}
