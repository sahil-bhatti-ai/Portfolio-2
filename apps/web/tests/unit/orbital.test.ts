import { describe, expect, it } from 'vitest';

import { gibsSnapshotUrl, imageryDate } from '@/lib/orbital/gibs';
import { compass, distanceKm, findPasses, fixAt, solarElevation, track } from '@/lib/orbital/orbit';
import {
  cleanStationName,
  mergeTles,
  parseTleText,
  pickSignal,
  pickSstvFrames,
  visitorFromHeaders,
} from '@/lib/orbital/parse';

const ISS_TLE = `ISS (ZARYA)
1 25544U 98067A   26341.90668910  .00009063  00000+0  16780-3 0  9997
2 25544  51.6297 160.3464 0007272 105.5746 254.6046 15.49777349598681
`;
const OTHER_TLE = `SL-16 R/B
1 22285U 92093B   26341.50000000  .00000100  00000+0  50000-4 0  9990
2 22285  71.0000 100.0000 0010000  90.0000 270.0000 14.15000000 10001
`;
const EPOCH = new Date('2026-12-08T00:00:00Z');

describe('parseTleText / mergeTles', () => {
  it('parses three-line groups and skips junk', () => {
    const tles = parseTleText(`garbage\n${OTHER_TLE}\n${ISS_TLE}trailing`);
    expect(tles.map((t) => t.norad)).toEqual([22285, 25544]);
    expect(tles[1]?.name).toBe('ISS (ZARYA)');
  });
  it('puts the ISS first and drops duplicates', () => {
    const iss = parseTleText(ISS_TLE);
    const merged = mergeTles(parseTleText(OTHER_TLE + ISS_TLE), iss);
    expect(merged.map((t) => t.norad)).toEqual([25544, 22285]);
  });
});

const IMG =
  'https://s3.eu-central-1.wasabisys.com/satnogs-network/data_obs/2026/11/16/7/1/data_1.png';
const AUDIO = 'https://network-satnogs.freetls.fastly.net/media/data_obs/2026/12/7/a.ogg';

describe('pickSstvFrames', () => {
  it('keeps only good PNG decodes from the SatNOGS media host, newest first', () => {
    const frames = pickSstvFrames([
      {
        id: 1,
        status: 'good',
        start: '2026-11-16T07:23:44Z',
        observation_frequency: 437550000,
        station_name: 'JH4XSY-pi',
        max_altitude: 64.4,
        demoddata: [
          { payload_demod: IMG },
          { payload_demod: IMG.replace('.png', '_g0') },
          { payload_demod: 'https://evil.example/x.png' },
        ],
      },
      { id: 2, status: 'bad', start: '2026-12-01T00:00:00Z', demoddata: [{ payload_demod: IMG }] },
      {
        id: 3,
        status: 'good',
        start: '2026-12-04T15:00:46Z',
        observation_frequency: 437800000,
        station_name: '(¯`·._.· I LOVE BALI ·._.·´¯)',
        max_altitude: 12,
        demoddata: [{ payload_demod: IMG }],
      },
    ]);
    expect(frames.map((f) => f.observationId)).toEqual([3, 1]);
    expect(frames[1]).toMatchObject({
      frequencyHz: 437550000,
      maxElevation: 64,
      observationUrl: 'https://network.satnogs.org/observations/1/',
    });
    expect(frames[0]?.station).toBe('I LOVE BALI');
  });
  it('lists mode-named decodes before raw dumps, keeping recency within each group', () => {
    const named = IMG.replace('data_1.png', 'data_1_robot36.png');
    const frames = pickSstvFrames([
      { id: 9, status: 'good', start: '2026-12-04T00:00:00Z', demoddata: [{ payload_demod: IMG }] },
      {
        id: 8,
        status: 'good',
        start: '2026-11-20T00:00:00Z',
        demoddata: [{ payload_demod: named }],
      },
      {
        id: 7,
        status: 'good',
        start: '2026-11-10T00:00:00Z',
        demoddata: [{ payload_demod: named }],
      },
    ]);
    expect(frames.map((f) => f.observationId)).toEqual([8, 7, 9]);
  });
  it('tolerates malformed input', () => {
    expect(pickSstvFrames(null)).toEqual([]);
    expect(pickSstvFrames({ detail: 'throttled' })).toEqual([]);
  });
});

describe('pickSignal', () => {
  const base = { status: 'good', start: 's', end: 'e', observation_frequency: 437800000 };
  it('prefers FM passes with a vetted signal, then the highest pass', () => {
    const pick = pickSignal([
      { ...base, id: 1, payload: AUDIO, transmitter_mode: 'AFSK', max_altitude: 80 },
      {
        ...base,
        id: 2,
        payload: AUDIO,
        transmitter_mode: 'FM',
        waterfall_status: 'with-signal',
        max_altitude: 20,
      },
      {
        ...base,
        id: 3,
        payload: AUDIO,
        transmitter_mode: 'FM',
        waterfall_status: 'with-signal',
        max_altitude: 58,
      },
      {
        ...base,
        id: 4,
        payload: 'https://archive.org/a.ogg',
        transmitter_mode: 'FM',
        waterfall_status: 'with-signal',
        max_altitude: 89,
      },
    ]);
    expect(pick?.observationId).toBe(3);
    expect(pick?.audioUrl).toBe(AUDIO);
  });
  it('returns null when nothing is playable', () => {
    expect(pickSignal([{ ...base, id: 1, payload: null }])).toBeNull();
    expect(pickSignal('nope')).toBeNull();
  });
});

describe('visitorFromHeaders', () => {
  it('reads and rounds the edge geo headers', () => {
    const v = visitorFromHeaders(
      new Headers({
        'x-vercel-ip-latitude': '30.73331',
        'x-vercel-ip-longitude': '76.77941',
        'x-vercel-ip-city': 'S%C3%A3o%20Paulo',
        'x-vercel-ip-country': 'BR',
        'x-vercel-ip-country-region': 'SP',
      }),
    );
    expect(v).toEqual({
      source: 'edge',
      lat: 30.73,
      lon: 76.78,
      city: 'São Paulo',
      region: 'SP',
      country: 'BR',
    });
  });
  it('falls back to Null Island without (valid) coordinates', () => {
    expect(visitorFromHeaders(new Headers()).source).toBe('fallback');
    expect(
      visitorFromHeaders(
        new Headers({ 'x-vercel-ip-latitude': '120', 'x-vercel-ip-longitude': '10' }),
      ),
    ).toMatchObject({ source: 'fallback', lat: 0, lon: 0 });
  });
  it('cleans station names', () => {
    expect(cleanStationName('<script>alert(1)</script>')).toBe('scriptalert(1)/script');
    expect(cleanStationName('')).toBe('unknown station');
    expect(cleanStationName('x'.repeat(50))).toHaveLength(32);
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

  it('finds well-formed passes over a mid-latitude observer', () => {
    const to = new Date(EPOCH.getTime() + 36 * 3_600_000);
    const passes = findPasses(iss.satrec, observer, EPOCH, to);
    expect(passes.length).toBeGreaterThanOrEqual(2);
    for (const p of passes) {
      expect(p.rise.getTime()).toBeLessThanOrEqual(p.peak.getTime());
      expect(p.peak.getTime()).toBeLessThanOrEqual(p.set.getTime());
      expect(p.set.getTime() - p.rise.getTime()).toBeLessThan(15 * 60_000);
      expect(p.maxElevation).toBeGreaterThan(0);
      expect(p.maxElevation).toBeLessThanOrEqual(90);
      const mid = fixAt(iss.satrec, observer, p.peak)!;
      expect(mid.elevation).toBeGreaterThan(0);
    }
  });

  it('agrees on simple geometry', () => {
    expect(distanceKm({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })).toBeCloseTo(111.2, 0);
    expect(compass(0)).toBe('N');
    expect(compass(224)).toBe('SW');
    expect(compass(359)).toBe('N');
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
