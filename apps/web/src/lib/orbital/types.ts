/** Shapes shared by the /api/orbital route and the homepage ground-station widgets. */

export type Visitor = {
  /** 'edge' = approximate location from the hosting edge (IP based); 'fallback' = unknown. */
  source: 'edge' | 'fallback';
  lat: number;
  lon: number;
  city: string | null;
  region: string | null;
  /** ISO 3166-1 alpha-2 country code. */
  country: string | null;
};

export type Tle = { name: string; norad: number; line1: string; line2: string };

export type SstvFrame = {
  imageUrl: string;
  observationId: number;
  observationUrl: string;
  start: string;
  frequencyHz: number;
  station: string;
  maxElevation: number;
};

export type SignalRecording = {
  audioUrl: string;
  observationId: number;
  observationUrl: string;
  start: string;
  end: string;
  frequencyHz: number;
  mode: string;
  description: string;
  station: string;
  stationLat: number;
  stationLon: number;
  maxElevation: number;
};

export type OrbitalPayload = {
  generatedAt: string;
  visitor: Visitor;
  /** ISS first, then bright/visual objects; null when CelesTrak was unreachable. */
  tles: Tle[] | null;
  sstv: SstvFrame[] | null;
  signal: SignalRecording | null;
};

export const ISS_NORAD = 25544;
