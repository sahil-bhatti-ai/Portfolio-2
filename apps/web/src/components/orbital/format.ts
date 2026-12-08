export function coord(lat: number, lon: number, digits = 2): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(digits)}°${ns} ${Math.abs(lon).toFixed(digits)}°${ew}`;
}

export function int(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function countryName(code: string | null): string | null {
  if (!code) return null;
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** "Nangal, Punjab, India". Region codes (Vercel's "PB") are dropped; names (Cloudflare's) kept. */
export function placeName(parts: {
  city?: string | null;
  region?: string | null;
  country?: string | null;
}): string | null {
  const region = parts.region && parts.region.length > 3 ? parts.region : null;
  const name = [
    parts.city,
    region === parts.city ? null : region,
    countryName(parts.country ?? null),
  ]
    .filter(Boolean)
    .join(', ');
  return name || null;
}
