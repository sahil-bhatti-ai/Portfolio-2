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
