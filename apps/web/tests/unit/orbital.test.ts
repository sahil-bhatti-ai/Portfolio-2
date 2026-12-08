import { describe, expect, it } from 'vitest';

import { gibsSnapshotUrl, imageryDate } from '@/lib/orbital/gibs';
import { distanceKm, fixAt, solarElevation, track } from '@/lib/orbital/orbit';
import { isCloudflareIp, parseTleText, visitorFromHeaders } from '@/lib/orbital/parse';

const ISS_TLE = `ISS (ZARYA)
1 25544U 98067A   26341.90668910  .00009063  00000+0  16780-3 0  9997
2 25544  51.6297 160.3464 0007272 105.5746 254.6046 15.49777349598681
`;
const OTHER_TLE = `SL-16 R/B
1 22285U 92093B   26341.50000000  .00000100  00000+0  50000-4 0  9990
2 22285  71.0000 100.0000 0010000  90.0000 270.0000 14.15000000 10001
`;
const EPOCH = new Date('2026-12-08T00:00:00Z');

describe('parseTleText', () => {
  it('parses three-line groups and skips junk', () => {
    const tles = parseTleText(`garbage\n${OTHER_TLE}\n${ISS_TLE}trailing`);
    expect(tles.map((t) => t.norad)).toEqual([22285, 25544]);
    expect(tles[1]?.name).toBe('ISS (ZARYA)');
  });
});

describe('visitorFromHeaders', () => {
  it('reads and rounds Vercel geo headers when the request reached Vercel directly', () => {
    const v = visitorFromHeaders(
      new Headers({
        'x-real-ip': '203.0.113.9',
        'x-vercel-ip-latitude': '30.73331',
        'x-vercel-ip-longitude': '76.77941',
        'x-vercel-ip-city': 'S%C3%A3o%20Paulo',
        'x-vercel-ip-country': 'BR',
        'x-vercel-ip-country-region': 'SP',
      }),
    );
    expect(v).toEqual({
      precision: 'city',
      lat: 30.73,
      lon: 76.78,
      city: 'São Paulo',
      region: 'SP',
      country: 'BR',
    });
  });

  // The bug: a visitor in Punjab, proxied through Cloudflare's Marseille edge.
  const marseille = {
    'x-vercel-ip-latitude': '43.3',
    'x-vercel-ip-longitude': '5.38',
    'x-vercel-ip-city': 'Marseille',
    'x-vercel-ip-country': 'FR',
  };

  it('prefers Cloudflare visitor-location headers over the Cloudflare edge Vercel sees', () => {
    const v = visitorFromHeaders(
      new Headers({
        ...marseille,
        'x-real-ip': '162.158.10.20',
        'cf-ray': 'a66cb819fce9658b-MRS',
        'cf-ipcountry': 'IN',
        'cf-iplatitude': '31.38931',
        'cf-iplongitude': '76.37452',
        'cf-ipcity': 'Nangal',
        'cf-region': 'Punjab',
        'cf-region-code': 'PB',
      }),
    );
    expect(v).toEqual({
      precision: 'city',
      lat: 31.39,
      lon: 76.37,
      city: 'Nangal',
      region: 'Punjab',
      country: 'IN',
    });
  });

  it('falls back to the country, never the edge location, when proxied without them', () => {
    expect(
      visitorFromHeaders(new Headers({ ...marseille, 'cf-ipcountry': 'IN', 'cf-ray': 'x-MRS' })),
    ).toEqual({ precision: 'country', country: 'IN' });
    // Even if Cloudflare's headers were stripped, a Cloudflare client IP gives it away.
    expect(visitorFromHeaders(new Headers({ ...marseille, 'x-real-ip': '172.68.1.1' }))).toEqual({
      precision: 'none',
    });
    expect(
      visitorFromHeaders(new Headers({ ...marseille, 'cf-ipcountry': 'XX', 'cf-ray': 'x' })),
    ).toEqual({ precision: 'none' });
  });

  it('knows nothing without valid coordinates', () => {
    expect(visitorFromHeaders(new Headers())).toEqual({ precision: 'none' });
    expect(
      visitorFromHeaders(
        new Headers({ 'x-vercel-ip-latitude': '120', 'x-vercel-ip-longitude': '10' }),
      ),
    ).toEqual({ precision: 'none' });
  });

  it('recognises Cloudflare edge addresses', () => {
    for (const ip of [
      '162.158.10.20',
      '104.21.74.37',
      '172.67.197.104',
      '2606:4700::1',
      '2a06:98c7::1',
      '::ffff:141.101.64.5',
    ])
      expect(isCloudflareIp(ip), ip).toBe(true);
    for (const ip of [
      '203.0.113.9',
      '49.36.1.1',
      '172.80.0.1',
      '2a06:98c8::1',
      '2001:db8::1',
      'junk',
    ])
      expect(isCloudflareIp(ip), ip).toBe(false);
  });
});

describe('orbit maths', () => {
  const iss = track(parseTleText(ISS_TLE)[0]!)!;
  const observer = { lat: 30.73, lon: 76.78 };

  it('puts the ISS in low Earth orbit at orbital speed', () => {
    const fix = fixAt(iss.satrec, observer, EPOCH)!;
    expect(fix.altitudeKm).toBeGreaterThan(380);
    expect(fix.altitudeKm).toBeLessThan(450);
    expect(fix.speedKmh).toBeGreaterThan(27_000);
    expect(fix.speedKmh).toBeLessThan(28_500);
    expect(Math.abs(fix.lat)).toBeLessThanOrEqual(51.7);
  });

  it('agrees on simple geometry', () => {
    expect(distanceKm({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })).toBeCloseTo(111.2, 0);
    // Equinox noon on the equator: sun near the zenith; midnight: far below.
    expect(solarElevation(0, 0, new Date('2026-03-20T12:07:00Z'))).toBeGreaterThan(85);
    expect(solarElevation(0, 0, new Date('2026-03-20T00:07:00Z'))).toBeLessThan(-85);
  });
});

describe('gibs', () => {
  it('builds a dated, aspect-corrected WMS snapshot URL', () => {
    const url = new URL(gibsSnapshotUrl('day', 60, 10, '2026-12-07'));
    expect(url.host).toBe('gibs.earthdata.nasa.gov');
    expect(url.searchParams.get('TIME')).toBe('2026-12-07');
    const [w, s, e, n] = url.searchParams.get('BBOX')!.split(',').map(Number);
    expect(n! - s!).toBeCloseTo(3);
    expect(e! - w!).toBeCloseTo(6, 1); // 1 / cos(60°) = 2
    expect(new URL(gibsSnapshotUrl('night', 0, 0, '2026-12-07')).searchParams.has('TIME')).toBe(
      false,
    );
    expect(imageryDate(EPOCH, 1)).toBe('2026-12-07');
  });
});
