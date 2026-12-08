import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { ImageResponse } from 'next/og';

// Copies of the @fontsource files (SIL OFL, licences alongside), vendored so the OG route can
// read them at runtime. Archivo Black stands in for the site's Arial Black, which cannot be
// redistributed.
function font(file: string) {
  return readFile(join(process.cwd(), 'assets/og', file));
}

export const OG_SIZE = { width: 1200, height: 630 };

const PAPER = '#f6f3e9';
const INK = '#21201a';
const MUTED = '#5b584d';
const ACID = '#edff68';

/** A registration mark: crosshair and ring, as drawn on a print sheet. */
function Reg({ style }: { style: React.CSSProperties }) {
  return (
    <div style={{ position: 'absolute', width: 30, height: 30, display: 'flex', ...style }}>
      <div
        style={{ position: 'absolute', left: 14, top: 0, width: 2, height: 30, background: INK }}
      />
      <div
        style={{ position: 'absolute', top: 14, left: 0, height: 2, width: 30, background: INK }}
      />
      <div
        style={{
          position: 'absolute',
          left: 7,
          top: 7,
          width: 16,
          height: 16,
          borderRadius: 8,
          border: `2px solid ${INK}`,
        }}
      />
    </div>
  );
}

/**
 * A halftone plate: a grid of ink dots whose size follows the tone (dark at one point,
 * fading out), as a one-colour print screen renders a photograph. Real dots, not a gradient.
 */
function HalftonePlate() {
  const n = 15;
  const cell = 15;
  const dots = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - n * 0.4, y - n * 0.42) / (n * 0.62);
      const tone = Math.max(0, Math.min(1, 1 - d * d));
      const r = Math.round(tone * cell * 0.5 * 10) / 10;
      dots.push(
        <div
          key={`${x}-${y}`}
          style={{
            position: 'absolute',
            left: x * cell + cell / 2 - r,
            top: y * cell + cell / 2 - r,
            width: r * 2,
            height: r * 2,
            borderRadius: r,
            background: INK,
          }}
        />,
      );
    }
  }
  return (
    <div
      style={{
        display: 'flex',
        position: 'relative',
        width: n * cell + 2,
        height: n * cell + 2,
        border: `2px solid ${INK}`,
        overflow: 'hidden',
      }}
    >
      {dots}
    </div>
  );
}

/** Field Notes card: paper, ink, one acid highlight, a halftone plate, registration marks. */
export async function ogImage({ title, label }: { title: string; label: string }) {
  const [display, mono, monoBold] = await Promise.all([
    font('archivo-black-latin-400-normal.woff'),
    font('ibm-plex-mono-latin-400-normal.woff'),
    font('ibm-plex-mono-latin-600-normal.woff'),
  ]);
  const size = title.length > 60 ? 50 : title.length > 36 ? 60 : 72;
  return new ImageResponse(
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        background: PAPER,
        color: INK,
        fontFamily: 'Plex Mono',
        padding: '56px 72px',
      }}
    >
      <Reg style={{ left: 22, top: 22 }} />
      <Reg style={{ right: 22, top: 22 }} />
      <Reg style={{ left: 22, bottom: 22 }} />
      <Reg style={{ right: 22, bottom: 22 }} />
      <div
        style={{ display: 'flex', flexDirection: 'column', flex: 1, borderTop: `3px solid ${INK}` }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            paddingTop: 14,
            fontSize: 22,
            letterSpacing: 2,
            color: MUTED,
            textTransform: 'uppercase',
          }}
        >
          <span>{label}</span>
          <span>Field Notes</span>
        </div>
        <div style={{ display: 'flex', flex: 1, alignItems: 'center', gap: 48 }}>
          <div
            style={{
              display: 'flex',
              flex: 1,
              fontFamily: 'Archivo Black',
              fontSize: size,
              lineHeight: 1.02,
              letterSpacing: -2,
            }}
          >
            {title}
          </div>
          <HalftonePlate />
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: `1px solid ${INK}`,
            paddingTop: 16,
          }}
        >
          <span style={{ fontFamily: 'Archivo Black', fontSize: 34, letterSpacing: -1 }}>
            Sahil Bhatti
          </span>
          <span
            style={{
              fontWeight: 600,
              fontSize: 24,
              letterSpacing: 1,
              background: ACID,
              padding: '4px 12px',
            }}
          >
            bysahil.dev
          </span>
        </div>
      </div>
    </div>,
    {
      ...OG_SIZE,
      fonts: [
        { name: 'Archivo Black', data: display, weight: 400, style: 'normal' },
        { name: 'Plex Mono', data: mono, weight: 400, style: 'normal' },
        { name: 'Plex Mono', data: monoBold, weight: 600, style: 'normal' },
      ],
    },
  );
}
