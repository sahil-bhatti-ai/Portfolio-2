'use client';

import './orbital.css';

import { useMemo } from 'react';

import { coord, int, mjd, place, utcClock } from './format';
import { findIss, issView, useIssPasses, useTracked } from './sky';
import { useNow, useOrbital } from './store';

/** The homepage greeting: a station address, the visitor's coordinates and the ISS's range. */
export function WelcomeBeacon() {
  const orbital = useOrbital();
  const now = useNow();
  const data = orbital.status === 'ready' ? orbital.data : null;
  const visitor = data?.visitor ?? null;
  const observer = useMemo(
    () => ({ lat: visitor?.lat ?? 0, lon: visitor?.lon ?? 0 }),
    [visitor?.lat, visitor?.lon],
  );
  const tracked = useTracked(data);
  const iss = findIss(tracked);
  const passes = useIssPasses(iss, observer, now);
  const view = issView(iss, observer, passes, now);

  let you: React.ReactNode = 'acquiring your coordinates…';
  if (orbital.status === 'error') you = 'signal lost — coordinates unavailable';
  if (visitor) {
    you = (
      <>
        {coord(visitor.lat, visitor.lon)} <span className="orb-dim">·</span> {place(visitor)}
      </>
    );
  }

  let overhead: React.ReactNode = 'computing orbit…';
  if (orbital.status === 'error' || (data && !data.tles)) overhead = 'orbital elements unavailable';
  if (view) {
    overhead = view.current ? (
      <>
        the ISS is <strong>above your horizon right now</strong>, {int(view.fix.rangeKm)} km away
      </>
    ) : (
      <>
        the ISS is {int(view.fix.rangeKm)} km from you, moving at {int(view.fix.speedKmh)} km/h
      </>
    );
  }

  return (
    <section className="orb-beacon" aria-label="Welcome">
      <p className="orb-beacon-top">
        <span>
          <span aria-hidden="true" className="orb-lamp" /> uplink established
        </span>
        <span aria-hidden={now === 0}>
          {now ? (
            <>
              UTC {utcClock(now)} <span className="orb-dim">· MJD {mjd(now)}</span>
            </>
          ) : (
            'UTC --:--:--'
          )}
        </span>
      </p>
      <p className="orb-beacon-title">
        Welcome to <strong>bysahil.dev</strong>
        <span aria-hidden="true" className="orb-cursor">
          █
        </span>
      </p>
      <dl className="orb-address">
        <div>
          <dt>station</dt>
          <dd>
            ~/bysahil.dev <span className="orb-dim">→</span> Earth (Sol III){' '}
            <span className="orb-dim">→</span> Orion Spur <span className="orb-dim">→</span> Milky
            Way <span className="orb-dim">→</span> Local Group <span className="orb-dim">→</span>{' '}
            Laniakea
          </dd>
        </div>
        <div>
          <dt>you</dt>
          <dd aria-live="polite">{you}</dd>
        </div>
        <div>
          <dt>overhead</dt>
          <dd>
            {overhead} <a href="#ground-station">ground station ↓</a>
          </dd>
        </div>
      </dl>
    </section>
  );
}
