import 'server-only';

import { cacheLife } from 'next/cache';

import { parseTleText } from './parse';
import { ISS_NORAD, type Tle } from './types';

const USER_AGENT = 'bysahil.dev-ground-station/1.0 (+https://www.bysahil.dev)';

/** The ISS's orbital elements. CelesTrak asks clients not to refetch within two hours. */
export async function getIssTle(): Promise<Tle> {
  'use cache';
  cacheLife({ stale: 3600, revalidate: 7200, expire: 86_400 });
  const url = `https://celestrak.org/NORAD/elements/gp.php?CATNR=${ISS_NORAD}&FORMAT=TLE`;
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/plain' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`celestrak.org answered ${response.status}`);
  const iss = parseTleText(await response.text()).find((t) => t.norad === ISS_NORAD);
  if (!iss) throw new Error('CelesTrak returned no ISS TLE');
  return iss;
}
