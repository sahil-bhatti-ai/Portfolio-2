'use client';

import { useMemo } from 'react';

import { compass, fixAt, type Fix, type Pass, type Tracked } from '@/lib/orbital/orbit';
import { ISS_NORAD, type Visitor } from '@/lib/orbital/types';

import { Corner, Placeholder, Readout } from './Corner';
import { coord, int, localTime, span } from './format';
import { findIss, issView, useIssPasses } from './sky';

const R = 46;

/** Polar sky plot: zenith in the centre, horizon on the rim, north up. */
function polar(azimuth: number, elevation: number): [number, number] {
  const r = (R * (90 - Math.max(0, elevation))) / 90;
  const a = (azimuth * Math.PI) / 180;
  return [50 + r * Math.sin(a), 50 - r * Math.cos(a)];
}

type Up = { tracked: Tracked; fix: Fix };

/** The pass's path across the sky plot, as SVG polyline points. */
function passTrack(
  iss: Tracked | undefined,
  observer: { lat: number; lon: number },
  pass: Pass | null,
): string {
  if (!iss || !pass) return '';
  const points: string[] = [];
  const t0 = pass.rise.getTime();
  const t1 = pass.set.getTime();
  for (let t = t0; t <= t1; t += Math.max(5000, (t1 - t0) / 40)) {
    const f = fixAt(iss.satrec, observer, new Date(t));
    if (f)
      points.push(
        polar(f.azimuth, f.elevation)
          .map((n) => n.toFixed(1))
          .join(','),
      );
  }
  return points.join(' ');
}

export function OverheadCorner({
  visitor,
  tracked,
  now,
  unavailable,
}: {
  visitor: Visitor | null;
  tracked: Tracked[];
  now: number;
  unavailable: boolean;
}) {
  const observer = useMemo(
    () => ({ lat: visitor?.lat ?? 0, lon: visitor?.lon ?? 0 }),
    [visitor?.lat, visitor?.lon],
  );
  const iss = findIss(tracked);
  const passes = useIssPasses(iss, observer, now);
  const view = issView(iss, observer, passes, now);

  // The whole catalogue moves slowly at this scale: refresh it every 5 s.
  const slow = now ? Math.floor(now / 5000) * 5000 : 0;
  const up = useMemo<Up[]>(() => {
    if (!slow) return [];
    const at = new Date(slow);
    return tracked
      .map((t) => ({ tracked: t, fix: fixAt(t.satrec, observer, at) }))
      .filter((u): u is Up => u.fix !== null && u.fix.elevation > 0);
  }, [tracked, observer, slow]);

  // ~40 propagations: cheap enough to redo on each one-second tick.
  const track = passTrack(iss, observer, view?.current ?? view?.next ?? null);

  if (unavailable) {
    return (
      <Corner code="ORB/02" title="Somewhere above you" status="no elements">
        <div className="orb-radar-wrap">
          <Placeholder>orbital elements unavailable — CelesTrak did not answer</Placeholder>
        </div>
      </Corner>
    );
  }
  if (!view || !visitor) {
    return (
      <Corner code="ORB/02" title="Somewhere above you" status="acquiring">
        <div className="orb-radar-wrap">
          <Placeholder>propagating orbits…</Placeholder>
        </div>
      </Corner>
    );
  }

  const others = up.filter((u) => u.tracked.tle.norad !== ISS_NORAD);
  const closest = [...others].sort((a, b) => a.fix.rangeKm - b.fix.rangeKm)[0];
  const [ix, iy] = polar(view.fix.azimuth, view.fix.elevation);
  const issUp = view.fix.elevation > 0;

  let status: React.ReactNode;
  if (view.current) {
    status = (
      <strong>
        ▲ passing now · el {Math.round(view.fix.elevation)}° {compass(view.fix.azimuth)} · sets in{' '}
        {span(view.current.set.getTime() - now)}
      </strong>
    );
  } else {
    status = <>below horizon · el {Math.round(view.fix.elevation)}°</>;
  }

  return (
    <Corner
      code="ORB/02"
      title="Somewhere above you"
      status={issUp ? 'iss overhead' : 'tracking'}
      live
    >
      <div className="orb-radar-wrap">
        <svg
          className="orb-radar"
          viewBox="0 0 100 100"
          role="img"
          aria-label={`Sky above you: ${up.length} tracked objects above the horizon${issUp ? ', including the ISS' : ''}.`}
        >
          <circle cx="50" cy="50" r={R} className="orb-ring" />
          <circle cx="50" cy="50" r={(R * 2) / 3} className="orb-ring orb-ring-faint" />
          <circle cx="50" cy="50" r={R / 3} className="orb-ring orb-ring-faint" />
          <path d={`M50 ${50 - R}V${50 + R}M${50 - R} 50H${50 + R}`} className="orb-ring-faint" />
          <g className="orb-sweep">
            <path d={`M50 50L50 ${50 - R}`} />
          </g>
          <text x="50" y="2.6" className="orb-axis">
            N
          </text>
          <text x="98.5" y="51.2" className="orb-axis">
            E
          </text>
          <text x="50" y="99.6" className="orb-axis">
            S
          </text>
          <text x="1.5" y="51.2" className="orb-axis">
            W
          </text>
          {track && <polyline points={track} className="orb-track" />}
          {others.map((u) => {
            const [x, y] = polar(u.fix.azimuth, u.fix.elevation);
            return <circle key={u.tracked.tle.norad} cx={x} cy={y} r="0.9" className="orb-sat" />;
          })}
          {issUp && (
            <g className="orb-iss">
              <rect x={ix - 2} y={iy - 2} width="4" height="4" />
              <text x={ix + 3.5} y={iy + 1.2}>
                ISS
              </text>
            </g>
          )}
        </svg>
      </div>
      <p className="orb-legend" aria-hidden="true">
        <span className="orb-key-iss" /> iss <span className="orb-key-track" />{' '}
        {view.current ? 'this pass' : 'next pass'} <span className="orb-key-sat" /> bright objects
      </p>
      <Readout
        rows={[
          ['iss', status],
          [
            'last',
            view.last ? (
              <>
                {span(now - view.last.set.getTime())} ago · peak{' '}
                {Math.round(view.last.maxElevation)}° · {localTime(view.last.peak)}
              </>
            ) : (
              'no pass above 10° in the last 24 h'
            ),
          ],
          [
            'next',
            view.next ? (
              <>
                in {span(view.next.rise.getTime() - now)} · peak{' '}
                {Math.round(view.next.maxElevation)}° · {localTime(view.next.rise)}
              </>
            ) : (
              'none above 10° in the next 36 h'
            ),
          ],
          [
            'fix',
            <>
              {coord(view.fix.lat, view.fix.lon, 1)} · {int(view.fix.altitudeKm)} km ·{' '}
              {int(view.fix.speedKmh)} km/h
            </>,
          ],
          [
            'nearest',
            closest ? (
              <>
                {closest.tracked.tle.name} · {int(closest.fix.rangeKm)} km · el{' '}
                {Math.round(closest.fix.elevation)}°{' '}
                <span className="orb-dim">
                  ({up.length}/{tracked.length} up)
                </span>
              </>
            ) : (
              'nothing bright above your horizon'
            ),
          ],
        ]}
      />
    </Corner>
  );
}
