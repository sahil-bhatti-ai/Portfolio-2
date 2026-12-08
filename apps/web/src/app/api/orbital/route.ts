import { headers } from 'next/headers';

import { getIssTle } from '@/lib/orbital/feeds';
import { visitorFromHeaders } from '@/lib/orbital/parse';
import type { OrbitalPayload } from '@/lib/orbital/types';

/**
 * Feeds the homepage ground station. The ISS elements are cached server-side;
 * the response carries the visitor's approximate location, so it is never
 * cached or stored.
 */
export async function GET() {
  const payload: OrbitalPayload = {
    generatedAt: new Date().toISOString(),
    visitor: visitorFromHeaders(await headers()),
    iss: await getIssTle().catch(() => null),
  };
  return Response.json(payload, {
    headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' },
  });
}
