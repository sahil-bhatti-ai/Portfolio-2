'use client';

import { useEffect, useRef, useState } from 'react';

import type { SstvFrame } from '@/lib/orbital/types';

import { Corner, Placeholder, Readout } from './Corner';
import { mhz, utcStamp } from './format';

/** How many frames to inspect (in order) when looking for a clean one to open on. */
const MAX_PROBES = 6;
/** Calibrated on real SatNOGS decodes at native resolution: clean pictures score ≲ 20. */
const NOISE_LIMIT = 22;
const DARK_LIMIT = 0.45;

/**
 * Score a decoded frame: mean horizontal pixel difference (static is high)
 * and the share of near-black pixels (a decode that lost the signal halfway).
 * SatNOGS serves frames with permissive CORS, so the canvas stays readable.
 */
async function isClean(url: string): Promise<boolean> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  await img.decode();
  // Native resolution: downscaling averages static away and hides it.
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) return false;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return false;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, w, h).data;
  let dark = 0;
  let diff = 0;
  let pairs = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i]! + d[i + 1]! + d[i + 2]! < 45) dark++;
    if ((i / 4) % w > 0) {
      diff +=
        Math.abs(d[i]! - d[i - 4]!) +
        Math.abs(d[i + 1]! - d[i - 3]!) +
        Math.abs(d[i + 2]! - d[i - 2]!);
      pairs++;
    }
  }
  return dark / (w * h) < DARK_LIMIT && diff / pairs / 3 < NOISE_LIMIT;
}

export function SstvCorner({ frames, loading }: { frames: SstvFrame[] | null; loading: boolean }) {
  const [index, setIndex] = useState(0);
  const [clean, setClean] = useState<Record<string, boolean>>({});
  const touched = useRef(false);
  const root = useRef<HTMLDivElement>(null);

  // Once the corner scrolls into view, open on the newest frame that decoded cleanly.
  useEffect(() => {
    const el = root.current;
    if (!frames || frames.length === 0 || !el) return;
    let cancelled = false;
    const probe = async () => {
      for (let i = 0; i < Math.min(MAX_PROBES, frames.length); i++) {
        const url = frames[i]!.imageUrl;
        const ok = await isClean(url).catch(() => false);
        if (cancelled) return;
        setClean((prev) => ({ ...prev, [url]: ok }));
        if (ok) {
          if (!touched.current) setIndex(i);
          return;
        }
      }
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          void probe();
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(el);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [frames]);

  if (loading || !frames || frames.length === 0) {
    return (
      <Corner
        code="ORB/03"
        title="Last transmission from the ISS"
        status={loading ? 'tuning' : 'no carrier'}
      >
        <div className="orb-frame orb-tv">
          <Placeholder>
            {loading ? 'waiting for the downlink…' : 'no decoded SSTV frames in the recent archive'}
          </Placeholder>
        </div>
      </Corner>
    );
  }

  const i = Math.min(index, frames.length - 1);
  const frame = frames[i]!;
  const isCleanFrame = clean[frame.imageUrl] === true;
  const go = (delta: number) => {
    touched.current = true;
    setIndex((i + delta + frames.length) % frames.length);
  };

  return (
    <Corner code="ORB/03" title="Last transmission from the ISS" status="archive">
      <figure className="orb-figure">
        <div className="orb-frame orb-tv" ref={root}>
          {/* eslint-disable-next-line @next/next/no-img-element -- remote SatNOGS decode */}
          <img
            key={frame.imageUrl}
            src={frame.imageUrl}
            crossOrigin="anonymous"
            alt={`Slow-scan television frame transmitted by the ISS and decoded by ground station ${frame.station} on ${utcStamp(frame.start)}${isCleanFrame ? '' : ' (raw, may be noisy)'}`}
            loading="lazy"
            decoding="async"
          />
          <span className="orb-overlay orb-tl">{mhz(frame.frequencyHz)} MHz · SSTV</span>
          <span className={isCleanFrame ? 'orb-overlay orb-br orb-clean' : 'orb-overlay orb-br'}>
            {isCleanFrame ? 'clean decode' : 'raw decode'}
          </span>
        </div>
        {frames.length > 1 && (
          <div className="orb-toggle" role="group" aria-label="Decoded frames">
            <button type="button" onClick={() => go(-1)} aria-label="Previous frame">
              ◂
            </button>
            <span className="orb-counter" aria-live="polite">
              frame {String(i + 1).padStart(2, '0')}/{String(frames.length).padStart(2, '0')}
            </span>
            <button type="button" onClick={() => go(1)} aria-label="Next frame">
              ▸
            </button>
          </div>
        )}
        <Readout
          rows={[
            ['source', 'International Space Station'],
            ['downlink', `${mhz(frame.frequencyHz)} MHz · slow-scan TV`],
            ['received', utcStamp(frame.start)],
            [
              'station',
              <>
                {frame.station} · peak {frame.maxElevation}°{' '}
                <a href={frame.observationUrl} rel="noopener noreferrer">
                  obs #{frame.observationId}
                </a>
              </>,
            ],
          ]}
        />
      </figure>
    </Corner>
  );
}
