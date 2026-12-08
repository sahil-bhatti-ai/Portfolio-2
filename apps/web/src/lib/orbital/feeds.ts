import 'server-only';

import { cacheLife } from 'next/cache';

import { parseTleText } from './parse';
import { ISS_NORAD, type Tle } from './types';

const USER_AGENT = 'bysahil.dev-ground-station/1.0 (+https://www.bysahil.dev)';

/**
 * Where to get the ISS's orbital elements, in order. CelesTrak refuses a
 * repeat download from the same address within two hours, and Vercel's
 * functions share addresses, so the ARISS and wheretheiss.at copies back it up.
 */
const ISS_TLE_SOURCES = [
  `https://celestrak.org/NORAD/elements/gp.php?CATNR=${ISS_NORAD}&FORMAT=TLE`,
  'https://live.ariss.org/iss.txt',
  `https://api.wheretheiss.at/v1/satellites/${ISS_NORAD}/tles?format=text`,
];

async function fetchIssTle(url: string): Promise<Tle> {
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/plain' },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`answered ${response.status}`);
  const iss = parseTleText(await response.text()).find((t) => t.norad === ISS_NORAD);
  if (!iss) throw new Error('returned no ISS TLE');
  return iss;
}

/** The ISS's orbital elements, cached for two hours (CelesTrak's asked-for minimum). */
export async function getIssTle(): Promise<Tle> {
  'use cache';
  cacheLife({ stale: 3600, revalidate: 7200, expire: 86_400 });
  const problems: string[] = [];
  for (const url of ISS_TLE_SOURCES) {
    try {
      return await fetchIssTle(url);
    } catch (error) {
      problems.push(`${new URL(url).host} ${error instanceof Error ? error.message : 'failed'}`);
    }
  }
  console.error(`ISS TLE unavailable: ${problems.join('; ')}`);
  throw new Error('No ISS TLE source answered');
}
