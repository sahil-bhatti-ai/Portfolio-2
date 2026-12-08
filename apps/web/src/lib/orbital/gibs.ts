/** NASA GIBS (Global Imagery Browse Services) WMS snapshots around a point. */
export const GIBS_HOST = 'gibs.earthdata.nasa.gov';

export type EarthLayer = 'day' | 'night';

const LAYERS: Record<EarthLayer, { id: string; label: string; daily: boolean }> = {
  day: { id: 'VIIRS_NOAA20_CorrectedReflectance_TrueColor', label: 'NOAA-20 / VIIRS', daily: true },
  night: { id: 'VIIRS_Black_Marble', label: 'Suomi NPP / VIIRS Black Marble', daily: false },
};

export function layerLabel(layer: EarthLayer): string {
  return LAYERS[layer].label;
}

/** YYYY-MM-DD, `daysAgo` days before `now` in UTC. Today's swaths are rarely complete. */
export function imageryDate(now: Date, daysAgo: number): string {
  return new Date(now.getTime() - daysAgo * 86_400_000).toISOString().slice(0, 10);
}

/**
 * A square-looking WMS snapshot centred on (lat, lon): `halfSpanDeg` of
 * latitude either side, longitude widened by 1/cos(lat) to keep the aspect.
 */
export function gibsSnapshotUrl(
  layer: EarthLayer,
  lat: number,
  lon: number,
  date: string | null,
  size = 480,
  halfSpanDeg = 1.5,
): string {
  const clampedLat = Math.max(-85 + halfSpanDeg, Math.min(85 - halfSpanDeg, lat));
  const dLon = Math.min(60, halfSpanDeg / Math.max(0.1, Math.cos((clampedLat * Math.PI) / 180)));
  const bbox = [lon - dLon, clampedLat - halfSpanDeg, lon + dLon, clampedLat + halfSpanDeg]
    .map((n) => n.toFixed(3))
    .join(',');
  const params = new URLSearchParams({
    SERVICE: 'WMS',
    REQUEST: 'GetMap',
    VERSION: '1.1.1',
    LAYERS: LAYERS[layer].id,
    STYLES: '',
    SRS: 'EPSG:4326',
    BBOX: bbox,
    WIDTH: String(size),
    HEIGHT: String(size),
    FORMAT: 'image/jpeg',
  });
  if (LAYERS[layer].daily && date) params.set('TIME', date);
  return `https://${GIBS_HOST}/wms/epsg4326/best/wms.cgi?${params.toString()}`;
}
