import type { Visitor } from '@/lib/orbital/types';

export function coord(lat: number, lon: number, digits = 2): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(digits)}°${ns} ${Math.abs(lon).toFixed(digits)}°${ew}`;
}

export function mhz(hz: number): string {
  return (hz / 1e6).toFixed(3);
}

export function int(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

/** 3h 04m · 12m 09s · 41s */
export function span(ms: number): string {
  const s = Math.max(0, Math.round(Math.abs(ms) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m > 0) return `${m}m ${String(sec).padStart(2, '0')}s`;
  return `${sec}s`;
}

export function localTime(date: Date): string {
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function utcStamp(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

export function utcClock(ms: number): string {
  return new Date(ms).toISOString().slice(11, 19);
}

/** Modified Julian Date — the astronomer's running day count. */
export function mjd(ms: number): string {
  return (ms / 86_400_000 + 40_587).toFixed(4);
}

export function countryName(code: string | null): string | null {
  if (!code) return null;
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

export function place(visitor: Visitor): string {
  if (visitor.source === 'fallback') return 'Null Island (origin unresolved)';
  const country = countryName(visitor.country);
  return [visitor.city, country].filter(Boolean).join(', ') || 'somewhere on Earth';
}
