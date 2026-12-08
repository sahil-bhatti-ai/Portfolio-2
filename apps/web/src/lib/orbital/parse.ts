/**
 * Pure parsers for the orbital feeds (CelesTrak TLEs, SatNOGS observations,
 * edge geolocation headers). No I/O here, so it is unit-tested directly.
 */
import { ISS_NORAD, type SignalRecording, type SstvFrame, type Tle, type Visitor } from './types';

/** Hosts we let the browser load SatNOGS media from (mirrored in the CSP). */
export const SATNOGS_IMAGE_HOST = 's3.eu-central-1.wasabisys.com';
export const SATNOGS_AUDIO_HOST = 'network-satnogs.freetls.fastly.net';

const MAX_SSTV_FRAMES = 16;

function hostIs(url: unknown, host: string): url is string {
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.host === host;
  } catch {
    return false;
  }
}

/** Ground-station names are free text; keep them short and printable. */
export function cleanStationName(raw: unknown): string {
  if (typeof raw !== 'string') return 'unknown station';
  let cleaned = raw
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N} ._\-/#()]/gu, '')
    .replace(/\s+/g, ' ')
    // Drop decorative punctuation around the name ("(¯`·._.· NAME ·._.·´¯)").
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/[^\p{L}\p{N})]+$/u, '');
  const open = (cleaned.match(/\(/g) ?? []).length;
  const close = (cleaned.match(/\)/g) ?? []).length;
  if (close > open) cleaned = cleaned.replace(/[^\p{L}\p{N}]+$/u, '');
  if (!cleaned) return 'unknown station';
  return cleaned.length > 32 ? `${cleaned.slice(0, 31)}…` : cleaned;
}

/** Three-line TLE text (name, line 1, line 2) → records; malformed groups are skipped. */
export function parseTleText(text: string): Tle[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter(Boolean);
  const out: Tle[] = [];
  for (let i = 0; i + 2 < lines.length;) {
    const [name, line1, line2] = [lines[i], lines[i + 1], lines[i + 2]];
    if (
      name !== undefined &&
      line1?.startsWith('1 ') &&
      line2?.startsWith('2 ') &&
      line1.length >= 69 &&
      line2.length >= 69
    ) {
      const norad = Number.parseInt(line1.slice(2, 7), 10);
      if (Number.isFinite(norad)) out.push({ name: name.trim(), norad, line1, line2 });
      i += 3;
    } else {
      i += 1;
    }
  }
  return out;
}

/** ISS first, then the rest without duplicates. */
export function mergeTles(...groups: Tle[][]): Tle[] {
  const seen = new Set<number>();
  const all: Tle[] = [];
  for (const tle of groups.flat()) {
    if (seen.has(tle.norad)) continue;
    seen.add(tle.norad);
    all.push(tle);
  }
  return all.sort((a, b) => Number(b.norad === ISS_NORAD) - Number(a.norad === ISS_NORAD));
}

type RawObservation = Record<string, unknown>;

function observationUrl(id: number) {
  return `https://network.satnogs.org/observations/${id}/`;
}

function num(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/** Decodes named after their SSTV mode (…_robot36.png) are small, complete frames. */
const MODE_NAMED = /_(robot\d+|pd\d+|martin\d|scottie\d|scottiedx)\.png$/i;

/**
 * Decoded SSTV frames. SatNOGS decodes are raw (often noisy), so we keep
 * several and let the visitor flip through. Mode-named decodes come first
 * (newest first within each group): they are the likeliest to be clean and
 * a fraction of the size of the raw dumps.
 */
export function pickSstvFrames(observations: unknown): SstvFrame[] {
  if (!Array.isArray(observations)) return [];
  const frames: SstvFrame[] = [];
  const sorted = (observations as RawObservation[])
    .filter((o) => o && typeof o === 'object' && o.status === 'good')
    .sort((a, b) => String(b.start).localeCompare(String(a.start)));
  for (const o of sorted) {
    const demod = Array.isArray(o.demoddata) ? (o.demoddata as RawObservation[]) : [];
    for (const d of demod) {
      const url = d?.payload_demod;
      if (!hostIs(url, SATNOGS_IMAGE_HOST) || !/\.png$/i.test(new URL(url).pathname)) continue;
      const id = num(o.id);
      frames.push({
        imageUrl: url,
        observationId: id,
        observationUrl: observationUrl(id),
        start: String(o.start),
        frequencyHz: num(o.observation_frequency),
        station: cleanStationName(o.station_name),
        maxElevation: Math.round(num(o.max_altitude)),
      });
    }
  }
  const named = (f: SstvFrame) => (MODE_NAMED.test(new URL(f.imageUrl).pathname) ? 0 : 1);
  // Array.prototype.sort is stable, so recency order holds within each group.
  return frames.sort((a, b) => named(a) - named(b)).slice(0, MAX_SSTV_FRAMES);
}

/**
 * The best recent ISS audio recording: prefer voice (FM) passes whose
 * waterfall was vetted as containing a signal, then the highest pass.
 */
export function pickSignal(observations: unknown): SignalRecording | null {
  if (!Array.isArray(observations)) return null;
  const usable = (observations as RawObservation[]).filter(
    (o) => o && o.status === 'good' && hostIs(o.payload, SATNOGS_AUDIO_HOST),
  );
  const score = (o: RawObservation) =>
    (o.transmitter_mode === 'FM' ? 200 : 0) +
    (o.waterfall_status === 'with-signal' ? 100 : 0) +
    num(o.max_altitude);
  const best = usable.sort((a, b) => score(b) - score(a))[0];
  if (!best) return null;
  const id = num(best.id);
  return {
    audioUrl: best.payload as string,
    observationId: id,
    observationUrl: observationUrl(id),
    start: String(best.start),
    end: String(best.end),
    frequencyHz: num(best.observation_frequency),
    mode: typeof best.transmitter_mode === 'string' ? best.transmitter_mode : 'unknown',
    description:
      typeof best.transmitter_description === 'string'
        ? best.transmitter_description.slice(0, 48)
        : '',
    station: cleanStationName(best.station_name),
    stationLat: num(best.station_lat),
    stationLon: num(best.station_lng),
    maxElevation: Math.round(num(best.max_altitude)),
  };
}

function header(headers: Headers, name: string): string | null {
  const value = headers.get(name);
  if (!value) return null;
  try {
    return decodeURIComponent(value).slice(0, 64);
  } catch {
    return value.slice(0, 64);
  }
}

/**
 * Approximate visitor location from the hosting edge's geo headers (Vercel).
 * Rounded to ~1 km; nothing is stored. Unknown → Null Island (0°, 0°).
 */
export function visitorFromHeaders(headers: Headers): Visitor {
  const lat = Number(headers.get('x-vercel-ip-latitude'));
  const lon = Number(headers.get('x-vercel-ip-longitude'));
  const valid =
    headers.get('x-vercel-ip-latitude') !== null &&
    headers.get('x-vercel-ip-longitude') !== null &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180;
  if (!valid) {
    return { source: 'fallback', lat: 0, lon: 0, city: null, region: null, country: null };
  }
  const country = header(headers, 'x-vercel-ip-country');
  return {
    source: 'edge',
    lat: Math.round(lat * 100) / 100,
    lon: Math.round(lon * 100) / 100,
    city: header(headers, 'x-vercel-ip-city'),
    region: header(headers, 'x-vercel-ip-country-region'),
    country: country && /^[A-Z]{2}$/.test(country) ? country : null,
  };
}
