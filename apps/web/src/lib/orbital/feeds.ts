import 'server-only';

import { cacheLife } from 'next/cache';

import { mergeTles, parseTleText, pickSignal, pickSstvFrames } from './parse';
import { ISS_NORAD, type SignalRecording, type SstvFrame, type Tle } from './types';

const USER_AGENT = 'bysahil.dev-ground-station/1.0 (+https://www.bysahil.dev)';
const SATNOGS = 'https://network.satnogs.org/api/observations/';

async function get(url: string, accept: string): Promise<Response> {
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: accept },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return response;
}

/**
 * ISS plus CelesTrak's "visual" group (~150 bright objects). CelesTrak asks
 * clients not to fetch a group more than once every two hours.
 */
export async function getTles(): Promise<Tle[]> {
  'use cache';
  cacheLife({ stale: 3600, revalidate: 7200, expire: 86_400 });
  const base = 'https://celestrak.org/NORAD/elements/gp.php';
  const [iss, visual] = await Promise.all([
    get(`${base}?CATNR=${ISS_NORAD}&FORMAT=TLE`, 'text/plain').then((r) => r.text()),
    get(`${base}?GROUP=visual&FORMAT=TLE`, 'text/plain').then((r) => r.text()),
  ]);
  const tles = mergeTles(parseTleText(iss), parseTleText(visual));
  if (!tles.some((t) => t.norad === ISS_NORAD)) throw new Error('CelesTrak returned no ISS TLE');
  return tles;
}

/** Latest decoded ISS SSTV frames received by SatNOGS ground stations. */
export async function getSstvFrames(): Promise<SstvFrame[]> {
  'use cache';
  cacheLife({ stale: 900, revalidate: 1800, expire: 86_400 });
  const url = `${SATNOGS}?norad_cat_id=${ISS_NORAD}&transmitter_mode=SSTV&status=good&format=json`;
  return pickSstvFrames(await (await get(url, 'application/json')).json());
}

/** A recent ISS radio recording (prefers the FM voice repeater). */
export async function getSignal(): Promise<SignalRecording | null> {
  'use cache';
  cacheLife({ stale: 900, revalidate: 1800, expire: 86_400 });
  const url = `${SATNOGS}?norad_cat_id=${ISS_NORAD}&status=good&format=json`;
  return pickSignal(await (await get(url, 'application/json')).json());
}
