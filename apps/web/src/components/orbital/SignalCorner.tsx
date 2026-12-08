'use client';

import { useEffect, useRef, useState } from 'react';

import type { SignalRecording } from '@/lib/orbital/types';

import { Corner, Placeholder, Readout } from './Corner';
import { mhz, utcStamp } from './format';

/** Audio band shown on the waterfall (voice lives below ~4 kHz). */
const MAX_AUDIO_HZ = 8000;

const BANDS = [
  { name: '2 m', lo: 144e6, hi: 148e6 },
  { name: '70 cm', lo: 430e6, hi: 440e6 },
];

function rgb(value: string): [number, number, number] {
  const hex = value.trim().replace('#', '');
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex.slice(0, 6);
  const n = Number.parseInt(full, 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [128, 128, 128];
}

function palette(el: Element) {
  const css = getComputedStyle(el);
  return {
    bg: rgb(css.getPropertyValue('--bg-subtle') || '#000'),
    mid: rgb(css.getPropertyValue('--accent') || '#48f'),
    hot: rgb(css.getPropertyValue('--fg') || '#fff'),
  };
}

function mix(a: number[], b: number[], t: number) {
  return a.map((v, i) => Math.round(v + ((b[i] ?? v) - v) * t));
}

function clock(seconds: number) {
  if (!Number.isFinite(seconds)) return '--:--';
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function BandRuler({ hz }: { hz: number }) {
  const band = BANDS.find((b) => hz >= b.lo && hz <= b.hi);
  if (!band) return null;
  const x = 4 + ((hz - band.lo) / (band.hi - band.lo)) * 92;
  const ticks = Array.from({ length: 21 }, (_, i) => 4 + i * 4.6);
  return (
    <svg className="orb-ruler" viewBox="0 0 100 16" aria-hidden="true">
      {ticks.map((t, i) => (
        <line key={t} x1={t} x2={t} y1={i % 5 === 0 ? 7 : 9.5} y2="12" />
      ))}
      <path d={`M${x} 0.5l-1.6 3.2h3.2z`} className="orb-ruler-mark" />
      <line x1={x} x2={x} y1="3.5" y2="12" className="orb-ruler-mark" />
      <text x="4" y="15.8">
        {band.lo / 1e6}
      </text>
      <text x="50" y="15.8" textAnchor="middle">
        {band.name} band
      </text>
      <text x="96" y="15.8" textAnchor="end">
        {band.hi / 1e6}
      </text>
    </svg>
  );
}

export function SignalCorner({
  signal,
  loading,
}: {
  signal: SignalRecording | null;
  loading: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const graph = useRef<{ ctx: AudioContext; analyser: AnalyserNode } | null>(null);
  const raf = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(Number.NaN);
  const [problem, setProblem] = useState<string | null>(null);

  // Idle screen: a faint noise floor, so the scope never looks dead.
  useEffect(() => {
    const canvas = canvasRef.current;
    const g = canvas?.getContext('2d');
    if (!canvas || !g) return;
    const { bg, mid } = palette(canvas);
    const img = g.createImageData(canvas.width, canvas.height);
    for (let i = 0; i < img.data.length; i += 4) {
      const [r, gg, b] = mix(bg, mid, Math.random() * 0.18);
      img.data.set([r!, gg!, b!, 255], i);
    }
    g.putImageData(img, 0, 0);
  }, [signal]);

  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      void graph.current?.ctx.close();
    },
    [],
  );

  function draw() {
    const canvas = canvasRef.current;
    const g = canvas?.getContext('2d');
    const node = graph.current;
    if (!canvas || !g || !node) return;
    const { bg, mid, hot } = palette(canvas);
    const bins = new Uint8Array(node.analyser.frequencyBinCount);
    const usable = Math.max(
      8,
      Math.floor((MAX_AUDIO_HZ / (node.ctx.sampleRate / 2)) * node.analyser.frequencyBinCount),
    );
    const row = g.createImageData(canvas.width, 1);
    const tick = () => {
      node.analyser.getByteFrequencyData(bins);
      // Scroll the waterfall down one line and paint the newest spectrum on top.
      g.drawImage(
        canvas,
        0,
        0,
        canvas.width,
        canvas.height - 1,
        0,
        1,
        canvas.width,
        canvas.height - 1,
      );
      for (let x = 0; x < canvas.width; x++) {
        const v = (bins[Math.floor((x / canvas.width) * usable)] ?? 0) / 255;
        const c = v < 0.55 ? mix(bg, mid, v / 0.55) : mix(mid, hot, (v - 0.55) / 0.45);
        row.data.set([c[0]!, c[1]!, c[2]!, 255], x * 4);
      }
      g.putImageData(row, 0, 0);
      raf.current = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(tick);
  }

  async function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    if (!audio.canPlayType('audio/ogg; codecs="vorbis"')) {
      setProblem('this browser cannot play Ogg Vorbis — download the recording instead');
      return;
    }
    try {
      if (!graph.current) {
        const ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.35;
        analyser.minDecibels = -95;
        analyser.maxDecibels = -25;
        ctx.createMediaElementSource(audio).connect(analyser).connect(ctx.destination);
        graph.current = { ctx, analyser };
      }
      await graph.current.ctx.resume();
      await audio.play();
      draw();
    } catch {
      setProblem('the recording could not be played');
    }
  }

  if (loading || !signal) {
    return (
      <Corner
        code="ORB/04"
        title="Signals from the void"
        status={loading ? 'tuning' : 'no carrier'}
      >
        <div className="orb-frame orb-scope">
          <Placeholder>{loading ? 'scanning the band…' : 'no recent recordings'}</Placeholder>
        </div>
      </Corner>
    );
  }

  return (
    <Corner
      code="ORB/04"
      title="Signals from the void"
      status={playing ? 'receiving' : 'standby'}
      live={playing}
    >
      <div className="orb-dial">
        <p className="orb-freq">
          <span>{mhz(signal.frequencyHz)}</span>
          <small>MHz {signal.mode}</small>
        </p>
        <BandRuler hz={signal.frequencyHz} />
      </div>
      <div className="orb-frame orb-scope">
        <canvas
          ref={canvasRef}
          width={256}
          height={96}
          aria-label="Live audio waterfall of the recording: frequency left to right (0 to 8 kHz), time scrolling down"
          role="img"
        />
        <span className="orb-overlay orb-tl">AF 0–8 kHz</span>
        <span className="orb-overlay orb-br">{playing ? '● rx' : '○ idle'}</span>
      </div>
      <audio
        ref={audioRef}
        src={signal.audioUrl}
        crossOrigin="anonymous"
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => {
          cancelAnimationFrame(raf.current);
          setPlaying(false);
        }}
        onEnded={() => {
          cancelAnimationFrame(raf.current);
          setPlaying(false);
        }}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onError={() => setProblem('the recording could not be loaded')}
      />
      <div className="orb-transport">
        <button type="button" onClick={toggle} aria-pressed={playing}>
          {playing ? '❚❚ pause' : '▶ listen'}
        </button>
        <input
          type="range"
          min={0}
          max={Number.isFinite(duration) ? duration : 0}
          step={0.1}
          value={time}
          disabled={!Number.isFinite(duration)}
          onChange={(e) => {
            if (audioRef.current) audioRef.current.currentTime = Number(e.currentTarget.value);
          }}
          aria-label="Position in recording"
        />
        <span className="orb-counter">
          {clock(time)}/{clock(duration)}
        </span>
      </div>
      {problem && (
        <p className="orb-problem" role="status">
          {problem}.{' '}
          <a href={signal.audioUrl} download>
            .ogg ↓
          </a>
        </p>
      )}
      <Readout
        rows={[
          ['source', `ISS · ${signal.description || signal.mode}`],
          ['received', utcStamp(signal.start)],
          [
            'station',
            <>
              {signal.station} · peak {signal.maxElevation}°{' '}
              <a href={signal.observationUrl} rel="noopener noreferrer">
                obs #{signal.observationId}
              </a>
            </>,
          ],
        ]}
      />
    </Corner>
  );
}
