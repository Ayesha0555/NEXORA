export type LatLng = { lat: number; lng: number };

export function haversine(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// 30 km/h = 500 m per minute (same as the backend)
export function etaMinutes(distanceM: number, speedKmh = 30): number {
  return Math.max(1, Math.ceil(distanceM / ((speedKmh * 1000) / 60)));
}

export function formatDistance(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;
}

// move `stepM` metres from `from` toward `to` (stops at the target)
export function stepToward(from: LatLng, to: LatLng, stepM: number): LatLng {
  const d = haversine(from, to);
  if (d <= stepM) return { ...to };
  const f = stepM / d;
  return {
    lat: from.lat + (to.lat - from.lat) * f,
    lng: from.lng + (to.lng - from.lng) * f,
  };
}