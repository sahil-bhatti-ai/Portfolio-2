/**
 * Orbit maths for the ground station (SGP4 via satellite.js). Pure functions:
 * run in the browser every second, and in unit tests.
 */
import {
  degreesLat,
  degreesLong,
  ecfToLookAngles,
  eciToEcf,
  eciToGeodetic,
  gstime,
  propagate,
  twoline2satrec,
  type SatRec,
} from 'satellite.js';

import type { Tle } from './types';

const DEG = 180 / Math.PI;
const RAD = Math.PI / 180;

export type Observer = { lat: number; lon: number; heightKm?: number };

export type Tracked = { tle: Tle; satrec: SatRec };

export type Fix = {
  /** Sub-satellite point. */
  lat: number;
  lon: number;
  altitudeKm: number;
  speedKmh: number;
  /** As seen by the observer. */
  azimuth: number;
  elevation: number;
  rangeKm: number;
};

export type Pass = { rise: Date; set: Date; peak: Date; maxElevation: number };

export function track(tle: Tle): Tracked | null {
  try {
    const satrec = twoline2satrec(tle.line1, tle.line2);
    return satrec.error ? null : { tle, satrec };
  } catch {
    return null;
  }
}

export function fixAt(satrec: SatRec, observer: Observer, date: Date): Fix | null {
  const pv = propagate(satrec, date);
  if (!pv || typeof pv.position !== 'object') return null;
  const gmst = gstime(date);
  const geo = eciToGeodetic(pv.position, gmst);
  const look = ecfToLookAngles(
    { latitude: observer.lat * RAD, longitude: observer.lon * RAD, height: observer.heightKm ?? 0 },
    eciToEcf(pv.position, gmst),
  );
  const v = pv.velocity;
  if (![geo.latitude, geo.longitude, look.elevation].every(Number.isFinite)) return null;
  return {
    lat: degreesLat(geo.latitude),
    lon: degreesLong(geo.longitude),
    altitudeKm: geo.height,
    speedKmh: Math.hypot(v.x, v.y, v.z) * 3600,
    azimuth: (look.azimuth * DEG + 360) % 360,
    elevation: look.elevation * DEG,
    rangeKm: look.rangeSat,
  };
}

function elevationAt(satrec: SatRec, observer: Observer, ms: number): number {
  return fixAt(satrec, observer, new Date(ms))?.elevation ?? -90;
}

/** Bisect the moment elevation crosses 0° between a (below) and b (above), or vice versa. */
function crossing(satrec: SatRec, observer: Observer, a: number, b: number): number {
  const aboveAtB = elevationAt(satrec, observer, b) > 0;
  let lo = a;
  let hi = b;
  for (let i = 0; i < 12 && hi - lo > 500; i++) {
    const mid = (lo + hi) / 2;
    if (elevationAt(satrec, observer, mid) > 0 === aboveAtB) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Passes above the horizon between `from` and `to`. A pass already in progress
 * at `from` (or still in progress at `to`) is clipped to the window.
 */
export function findPasses(
  satrec: SatRec,
  observer: Observer,
  from: Date,
  to: Date,
  stepSeconds = 30,
): Pass[] {
  const passes: Pass[] = [];
  const step = stepSeconds * 1000;
  let prevT = from.getTime();
  let prevEl = elevationAt(satrec, observer, prevT);
  let current: { rise: number; peak: number; maxEl: number } | null =
    prevEl > 0 ? { rise: prevT, peak: prevT, maxEl: prevEl } : null;
  for (let t = prevT + step; t <= to.getTime(); t += step) {
    const el = elevationAt(satrec, observer, t);
    if (el > 0 && prevEl <= 0) {
      current = { rise: crossing(satrec, observer, prevT, t), peak: t, maxEl: el };
    } else if (el > 0 && current && el > current.maxEl) {
      current.peak = t;
      current.maxEl = el;
    } else if (el <= 0 && prevEl > 0 && current) {
      const set = crossing(satrec, observer, prevT, t);
      passes.push({
        rise: new Date(current.rise),
        set: new Date(set),
        peak: new Date(current.peak),
        maxElevation: current.maxEl,
      });
      current = null;
    }
    prevT = t;
    prevEl = el;
  }
  if (current) {
    passes.push({
      rise: new Date(current.rise),
      set: new Date(prevT),
      peak: new Date(current.peak),
      maxElevation: current.maxEl,
    });
  }
  return passes;
}

/** Great-circle distance in km. */
export function distanceKm(a: Observer, b: Observer): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Approximate solar elevation (degrees) at a place and time — good to ~1°. */
export function solarElevation(lat: number, lon: number, date: Date): number {
  const day = date.getTime() / 86_400_000 + 2440587.5 - 2451545.0;
  const meanLon = (280.46 + 0.9856474 * day) % 360;
  const meanAnomaly = ((357.528 + 0.9856003 * day) % 360) * RAD;
  const eclipticLon =
    (meanLon + 1.915 * Math.sin(meanAnomaly) + 0.02 * Math.sin(2 * meanAnomaly)) * RAD;
  const obliquity = (23.439 - 0.0000004 * day) * RAD;
  const declination = Math.asin(Math.sin(obliquity) * Math.sin(eclipticLon));
  const rightAscension = Math.atan2(
    Math.cos(obliquity) * Math.sin(eclipticLon),
    Math.cos(eclipticLon),
  );
  const gmstHours = (18.697374558 + 24.06570982441908 * day) % 24;
  const hourAngle = (gmstHours * 15 + lon) * RAD - rightAscension;
  const latR = lat * RAD;
  return (
    Math.asin(
      Math.sin(latR) * Math.sin(declination) +
        Math.cos(latR) * Math.cos(declination) * Math.cos(hourAngle),
    ) * DEG
  );
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
export function compass(azimuth: number): string {
  return COMPASS[Math.round((((azimuth % 360) + 360) % 360) / 45) % 8] ?? 'N';
}
