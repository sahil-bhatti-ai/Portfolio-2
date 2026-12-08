/**
 * Pure parsers for the ground station: CelesTrak TLE text and the visitor's
 * approximate location from request headers. No I/O, so unit-tested directly.
 */
import type { Tle, Visitor } from './types';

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

function header(headers: Headers, name: string): string | null {
  const value = headers.get(name);
  if (!value) return null;
  try {
    return decodeURIComponent(value).slice(0, 64);
  } catch {
    return value.slice(0, 64);
  }
}

function countryCode(value: string | null): string | null {
  // Cloudflare uses XX for unknown and T1 for Tor.
  return value && /^[A-Z]{2}$/.test(value) && value !== 'XX' && value !== 'T1' ? value : null;
}

function coords(latRaw: string | null, lonRaw: string | null): { lat: number; lon: number } | null {
  if (latRaw === null || lonRaw === null || latRaw === '' || lonRaw === '') return null;
  const lat = Number(latRaw);
  const lon = Number(lonRaw);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
    return null;
  // Rounded to ~1 km: city-level is all an IP can honestly say.
  return { lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100 };
}

/* Cloudflare's published edge ranges (cloudflare.com/ips), for spotting a proxied request. */
const CF_V4: [number, number][] = [
  '173.245.48.0/20',
  '103.21.244.0/22',
  '103.22.200.0/22',
  '103.31.4.0/22',
  '141.101.64.0/18',
  '108.162.192.0/18',
  '190.93.240.0/20',
  '188.114.96.0/20',
  '197.234.240.0/22',
  '198.41.128.0/17',
  '162.158.0.0/15',
  '104.16.0.0/13',
  '104.24.0.0/14',
  '172.64.0.0/13',
  '131.0.72.0/22',
].map((cidr) => {
  const [ip, bits] = cidr.split('/') as [string, string];
  return [ipv4ToInt(ip)!, Number(bits)];
});
const CF_V6 = ['2400:cb00:', '2606:4700:', '2803:f800:', '2405:b500:', '2405:8100:', '2c0f:f248:'];

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255))
    return null;
  return ((parts[0]! << 24) | (parts[1]! << 16) | (parts[2]! << 8) | parts[3]!) >>> 0;
}

export function isCloudflareIp(raw: string): boolean {
  const ip = raw.trim().toLowerCase();
  const v4 = ipv4ToInt(ip.replace(/^::ffff:/, ''));
  if (v4 !== null) {
    return CF_V4.some(([base, bits]) => {
      const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
      return (v4 & mask) >>> 0 === (base & mask) >>> 0;
    });
  }
  if (!ip.includes(':')) return false;
  if (CF_V6.some((prefix) => ip.startsWith(prefix))) return true;
  // 2a06:98c0::/29 covers 2a06:98c0 – 2a06:98c7.
  return /^2a06:98c[0-7]:/.test(ip);
}

/**
 * The visitor's approximate location. Nothing is stored.
 *
 * bysahil.dev sits behind Cloudflare, so the address Vercel geolocates is a
 * Cloudflare data centre (a visitor in Punjab came out as Marseille). When the
 * request came through Cloudflare, only Cloudflare's own headers describe the
 * visitor: its visitor-location headers if that Managed Transform is on,
 * otherwise just CF-IPCountry. Vercel's headers are used only when the
 * request reached Vercel directly.
 */
export function visitorFromHeaders(headers: Headers): Visitor {
  const country = countryCode(headers.get('cf-ipcountry'));
  const forwardedFor = headers.get('x-real-ip') ?? headers.get('x-forwarded-for')?.split(',')[0];
  const viaCloudflare =
    headers.has('cf-ray') ||
    headers.has('cf-connecting-ip') ||
    country !== null ||
    (forwardedFor ? isCloudflareIp(forwardedFor) : false);

  if (viaCloudflare) {
    const at = coords(headers.get('cf-iplatitude'), headers.get('cf-iplongitude'));
    if (at) {
      return {
        precision: 'city',
        ...at,
        city: header(headers, 'cf-ipcity'),
        region: header(headers, 'cf-region') ?? header(headers, 'cf-region-code'),
        country,
      };
    }
    return country ? { precision: 'country', country } : { precision: 'none' };
  }

  const at = coords(headers.get('x-vercel-ip-latitude'), headers.get('x-vercel-ip-longitude'));
  if (!at) return { precision: 'none' };
  return {
    precision: 'city',
    ...at,
    city: header(headers, 'x-vercel-ip-city'),
    region: header(headers, 'x-vercel-ip-country-region'),
    country: countryCode(headers.get('x-vercel-ip-country')),
  };
}
