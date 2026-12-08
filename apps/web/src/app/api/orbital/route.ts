import { headers } from 'next/headers';

import { getSignal, getSstvFrames, getTles } from '@/lib/orbital/feeds';
import { visitorFromHeaders } from '@/lib/orbital/parse';
import type { OrbitalPayload } from '@/lib/orbital/types';

/**
 * Feeds the homepage ground station. Upstream data is cached server-side;
 * the response itself carries the visitor's approximate location, so it is
 * never cached or stored.
 */
export async function GET() {
  const visitor = visitorFromHeaders(await headers());
  const settle = <T>(promise: Promise<T>) => promise.catch(() => null);
  const [tles, sstv, signal] = await Promise.all([
    settle(getTles()),
    settle(getSstvFrames()),
    settle(getSignal()),
  ]);
  const payload: OrbitalPayload = {
    generatedAt: new Date().toISOString(),
    visitor,
    tles,
    sstv: sstv && sstv.length > 0 ? sstv : null,
    signal,
  };
  return Response.json(payload, {
    headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' },
  });
}
