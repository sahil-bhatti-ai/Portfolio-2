/** How precisely the visitor's location is known, best first. */
export type Visitor =
  | {
      /** City-level, from the IP: Cloudflare's visitor-location headers, or Vercel's when not proxied. */
      precision: 'city';
      lat: number;
      lon: number;
      city: string | null;
      region: string | null;
      /** ISO 3166-1 alpha-2 country code. */
      country: string | null;
    }
  /** Behind Cloudflare without its location headers: only the country is trustworthy. */
  | { precision: 'country'; country: string }
  | { precision: 'none' };

export type Tle = { name: string; norad: number; line1: string; line2: string };

export type OrbitalPayload = {
  generatedAt: string;
  visitor: Visitor;
  /** Null when CelesTrak was unreachable. */
  iss: Tle | null;
};

export const ISS_NORAD = 25544;
