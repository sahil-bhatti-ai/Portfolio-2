'use client';

import { useState } from 'react';

import { gibsSnapshotUrl, imageryDate, layerLabel, type EarthLayer } from '@/lib/orbital/gibs';
import { solarElevation } from '@/lib/orbital/orbit';
import type { Visitor } from '@/lib/orbital/types';

import { Corner, Placeholder } from './Corner';
import { coord, place } from './format';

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

export function VisitorCorner({
  visitor,
  now,
  lost,
}: {
  visitor: Visitor | null;
  now: number;
  lost: boolean;
}) {
  const [choice, setChoice] = useState<EarthLayer | null>(null);
  const [daysBack, setDaysBack] = useState(1);
  const [failed, setFailed] = useState(false);

  if (!visitor || !now) {
    return (
      <Corner
        code="ORB/01"
        title="Your corner of Earth"
        status={lost ? 'signal lost' : 'acquiring'}
      >
        <div className="orb-frame orb-square">
          <Placeholder>{lost ? 'could not reach the ground station' : 'locating you…'}</Placeholder>
        </div>
      </Corner>
    );
  }

  const sun = solarElevation(visitor.lat, visitor.lon, new Date(now));
  const layer: EarthLayer = choice ?? (sun < -6 ? 'night' : 'day');
  const date = imageryDate(new Date(now), daysBack);
  const src = gibsSnapshotUrl(layer, visitor.lat, visitor.lon, date);

  function pick(next: EarthLayer) {
    setChoice(next);
    setDaysBack(1);
    setFailed(false);
  }

  return (
    <Corner
      code="ORB/01"
      title="Your corner of Earth"
      status={layer === 'night' ? 'night side' : 'day side'}
    >
      <figure className="orb-figure">
        <div className="orb-frame orb-square">
          {failed ? (
            <Placeholder>no clear imagery for this patch of sky</Placeholder>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- remote NASA imagery, sized by URL
            <img
              key={src}
              src={src}
              crossOrigin="anonymous"
              alt={`Satellite view (${layer === 'night' ? 'city lights at night' : 'true colour'}) of the area around ${place(visitor)}`}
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
          <svg className="orb-reticle" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="7" />
            <path d="M50 30v12M50 58v12M30 50h12M58 50h12" />
          </svg>
          <span className="orb-overlay orb-tl">{coord(visitor.lat, visitor.lon, 1)}</span>
          <span className="orb-overlay orb-br">±165 km</span>
        </div>
        <div className="orb-toggle" role="group" aria-label="Imagery">
          {(['day', 'night'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={layer === option}
              onClick={() => pick(option)}
            >
              {option}
            </button>
          ))}
          <span className="orb-dim">sun {Math.round(sun)}°</span>
        </div>
        <figcaption>
          {visitor.source === 'edge' ? (
            <>
              You are visiting from <strong>{place(visitor)}</strong>. This is your corner of Earth
              from orbit.
            </>
          ) : (
            <>
              Your origin could not be resolved, so you are parked at <strong>Null Island</strong>{' '}
              (0°, 0°) in the Gulf of Guinea.
            </>
          )}{' '}
          <span className="orb-dim">
            {layerLabel(layer)}
            {layer === 'day' ? `, ${date}` : ''} · NASA GIBS · location approximate, from your IP,
            never stored.
          </span>
        </figcaption>
      </figure>
    </Corner>
  );
}
