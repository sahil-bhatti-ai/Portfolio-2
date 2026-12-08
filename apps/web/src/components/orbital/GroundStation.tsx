'use client';

import './orbital.css';

import { useMemo, useState } from 'react';

import { gibsSnapshotUrl, imageryDate, layerLabel, type EarthLayer } from '@/lib/orbital/gibs';
import { distanceKm, fixAt, solarElevation, track } from '@/lib/orbital/orbit';

import { coord, countryName, int, placeName } from './format';
import { useNow, useOrbital } from './store';

type Point = { lat: number; lon: number };
type Device = Point & { accuracyM: number };
type Ask = 'idle' | 'asking' | 'denied' | 'failed';

/** Within this distance the IP's city name still describes the device's position. */
const SAME_PLACE_KM = 40;

/**
 * Where the visitor is reading from, their patch of Earth from orbit, and how
 * far away the ISS is. The IP gives a city at best; the device's position is
 * opt-in, stays in the browser and is never sent to this site.
 */
export function GroundStation() {
  const orbital = useOrbital();
  const now = useNow();
  const [device, setDevice] = useState<Device | null>(null);
  const [ask, setAsk] = useState<Ask>('idle');

  const data = orbital.status === 'ready' ? orbital.data : null;
  const visitor = data?.visitor ?? null;
  const ipPoint = visitor?.precision === 'city' ? visitor : null;
  const point: Point | null = device ?? ipPoint;
  const iss = useMemo(() => (data?.iss ? track(data.iss) : null), [data]);
  const fix = iss && now ? fixAt(iss.satrec, point ?? { lat: 0, lon: 0 }, new Date(now)) : null;

  const country = visitor && visitor.precision !== 'none' ? visitor.country : null;
  let place: string;
  if (orbital.status === 'loading') place = 'locating…';
  else if (orbital.status === 'error') place = 'could not reach the ground station';
  else if (device) {
    const near = ipPoint && distanceKm(device, ipPoint) <= SAME_PLACE_KM;
    place = (near ? placeName(ipPoint) : countryName(country)) ?? 'your device’s position';
  } else if (ipPoint) place = placeName(ipPoint) ?? 'somewhere on Earth';
  else place = countryName(country) ?? 'unknown';

  let precision: React.ReactNode = null;
  if (device) precision = `±${int(Math.max(device.accuracyM, 10))} m, from your device`;
  else if (ipPoint) precision = 'approximate, from your IP address';
  else if (country) precision = 'country only, from your IP address';

  function locate() {
    if (!('geolocation' in navigator)) return setAsk('failed');
    setAsk('asking');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setDevice({
          lat: Math.round(coords.latitude * 1000) / 1000,
          lon: Math.round(coords.longitude * 1000) / 1000,
          accuracyM: coords.accuracy,
        });
        setAsk('idle');
      },
      (error) => setAsk(error.code === error.PERMISSION_DENIED ? 'denied' : 'failed'),
      { enableHighAccuracy: false, maximumAge: 600_000, timeout: 15_000 },
    );
  }

  let issText: React.ReactNode = 'computing orbit…';
  if (orbital.status === 'error' || (data && !data.iss)) issText = 'orbital elements unavailable';
  else if (fix && point) {
    issText =
      fix.elevation > 0 ? (
        <>
          <strong>above your horizon now</strong>, {int(fix.rangeKm)} km away
        </>
      ) : (
        <>
          {int(fix.rangeKm)} km from you, moving at {int(fix.speedKmh)} km/h
        </>
      );
  } else if (fix) {
    issText = `over ${coord(fix.lat, fix.lon, 1)}, ${int(fix.altitudeKm)} km up`;
  }

  return (
    <div className="orb-panel">
      {point && now ? (
        <EarthView
          key={`${point.lat},${point.lon}`}
          point={point}
          now={now}
          halfSpanDeg={device ? 0.5 : 1.5}
        />
      ) : (
        <div className="orb-frame">
          <p className="orb-placeholder">
            {orbital.status === 'loading'
              ? 'locating…'
              : country
                ? 'Your IP address only gives your country. Use your precise location to see your patch of Earth.'
                : 'No location to show.'}
          </p>
        </div>
      )}
      <div className="orb-text">
        <dl className="orb-readout">
          <div>
            <dt>You</dt>
            <dd aria-live="polite">{place}</dd>
          </div>
          {(point || precision) && (
            <div>
              <dt>Position</dt>
              <dd>
                {point && coord(point.lat, point.lon)}
                {point && precision && <span className="orb-dim"> · </span>}
                {precision && <span className="orb-dim">{precision}</span>}
              </dd>
            </div>
          )}
          <div>
            <dt>ISS</dt>
            <dd>{issText}</dd>
          </div>
        </dl>
        {!device && orbital.status !== 'loading' && (
          <p className="orb-actions">
            <button type="button" onClick={locate} disabled={ask === 'asking'}>
              {ask === 'asking' ? 'Locating…' : 'Use my precise location'}
            </button>
            <span className="orb-dim" role="status">
              {ask === 'denied' && 'Permission denied, so this stays approximate.'}
              {ask === 'failed' && 'Your browser could not provide a position.'}
            </span>
          </p>
        )}
        <p className="orb-note">
          Nothing about your location is stored. A precise position stays in your browser; only the
          request for the satellite image goes to NASA.
        </p>
      </div>
    </div>
  );
}

const MAX_DAYS_BACK = 3;

/** GIBS answers missing days with a uniform tile; sample a few pixels to tell. */
function looksBlank(img: HTMLImageElement): boolean {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 8;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, 8, 8);
    const px = ctx.getImageData(0, 0, 8, 8).data;
    for (let i = 4; i < px.length; i += 4) {
      if (Math.abs(px[i]! - px[0]!) + Math.abs(px[i + 1]! - px[1]!) > 6) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function EarthView({
  point,
  now,
  halfSpanDeg,
}: {
  point: Point;
  now: number;
  halfSpanDeg: number;
}) {
  const [daysBack, setDaysBack] = useState(1);
  const [failed, setFailed] = useState(false);
  // Night side: city lights read better than a black true-colour tile.
  const layer: EarthLayer =
    solarElevation(point.lat, point.lon, new Date(now)) < -6 ? 'night' : 'day';
  const date = imageryDate(new Date(now), daysBack);
  const src = gibsSnapshotUrl(layer, point.lat, point.lon, date, 480, halfSpanDeg);

  return (
    <figure className="orb-figure">
      <div className="orb-frame">
        {failed ? (
          <p className="orb-placeholder">No clear imagery for this patch of Earth.</p>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- remote NASA imagery, sized by URL
          <img
            key={src}
            src={src}
            crossOrigin="anonymous"
            alt={`Satellite view (${layer === 'night' ? 'city lights at night' : 'true colour'}) of the area around ${coord(point.lat, point.lon, 1)}`}
            width={480}
            height={480}
            loading="lazy"
            decoding="async"
            onLoad={(e) => {
              if (layer === 'day' && looksBlank(e.currentTarget)) {
                if (daysBack < MAX_DAYS_BACK) setDaysBack(daysBack + 1);
                else setFailed(true);
              }
            }}
            onError={() => setFailed(true)}
          />
        )}
        {!failed && (
          <svg className="orb-reticle" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="6" />
            <path d="M50 32v11M50 57v11M32 50h11M57 50h11" />
          </svg>
        )}
        <span className="orb-overlay" aria-hidden="true">
          ±{int(halfSpanDeg * 111)} km
        </span>
      </div>
      <figcaption>
        {layerLabel(layer)}
        {layer === 'day' ? `, ${date}` : ''} · NASA GIBS
      </figcaption>
    </figure>
  );
}
