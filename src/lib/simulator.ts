import { pushLocation, setEnRoute } from './api';
import { LatLng, stepToward, haversine } from './geo';

// Hubballi demo path (user walking). Edit freely.
export const USER_PATH: LatLng[] = [
  { lat: 15.3647, lng: 75.1240 },
  { lat: 15.3652, lng: 75.1246 },
  { lat: 15.3658, lng: 75.1253 },
  { lat: 15.3664, lng: 75.1261 },
  { lat: 15.3670, lng: 75.1269 },
  { lat: 15.3677, lng: 75.1276 },
  { lat: 15.3684, lng: 75.1282 },
  { lat: 15.3691, lng: 75.1288 },
  { lat: 15.3698, lng: 75.1295 },
  { lat: 15.3705, lng: 75.1302 },
];

// second user ~100 m away from the first (for incident grouping)
export const NEARBY_USER_START: LatLng = { lat: 15.3655, lng: 75.1248 };

// where the responder starts (about 1.5 km away)
export const RESPONDER_START: LatLng = { lat: 15.3520, lng: 75.1150 };

function densify(path: LatLng[], perSegment = 4): LatLng[] {
  const out: LatLng[] = [];
  for (let i = 0; i < path.length - 1; i++) {
    for (let k = 0; k < perSegment; k++) {
      const f = k / perSegment;
      out.push({
        lat: path[i].lat + (path[i + 1].lat - path[i].lat) * f,
        lng: path[i].lng + (path[i + 1].lng - path[i].lng) * f,
      });
    }
  }
  out.push(path[path.length - 1]);
  return out;
}

export type SimHandle = { stop: () => void };

export function startUserSimulator(
  alertId: string,
  opts: {
    path?: LatLng[];
    startBattery?: number;
    intervalMs?: number;
    loop?: boolean;
    onTick?: (p: LatLng, battery: number) => void;
    onStop?: (reason: string) => void;
  } = {}
): SimHandle {
  const path = densify(opts.path ?? USER_PATH);
  const interval = opts.intervalMs ?? 2000;
  let i = 0;
  let tick = 0;
  let battery = opts.startBattery ?? 90;
  let stopped = false;
  let busy = false;

  const stop = (reason = 'stopped') => {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    opts.onStop?.(reason);
  };

  const timer = setInterval(async () => {
    if (stopped || busy) return;
    busy = true;
    try {
      const p = path[i];
      await pushLocation(alertId, p.lat, p.lng, battery);
      opts.onTick?.(p, battery);
      tick++;
      if (tick % 5 === 0) battery = Math.max(1, battery - 1);
      i++;
      if (i >= path.length) {
        if (opts.loop) i = 0; else stop('path finished');
      }
    } catch (e: any) {
      stop(e?.message ?? 'server refused');
    } finally {
      busy = false;
    }
  }, interval);

  return { stop: () => stop('stopped by app') };
}

export function startResponderSimulator(
  alertId: string,
  getTarget: () => LatLng | null,
  opts: {
    start?: LatLng;
    stepM?: number;
    intervalMs?: number;
    onTick?: (p: LatLng, distanceM: number) => void;
    onArrive?: () => void;
    onStop?: (reason: string) => void;
  } = {}
): SimHandle {
  let pos = opts.start ?? RESPONDER_START;
  const step = opts.stepM ?? 60;
  const interval = opts.intervalMs ?? 2000;
  let stopped = false;
  let busy = false;

  const stop = (reason = 'stopped') => {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    opts.onStop?.(reason);
  };

  const timer = setInterval(async () => {
    if (stopped || busy) return;
    const target = getTarget();
    if (!target) return;
    busy = true;
    try {
      pos = stepToward(pos, target, step);
      await setEnRoute(alertId, pos.lat, pos.lng);
      const d = haversine(pos, target);
      opts.onTick?.(pos, d);
      if (d < 15) { opts.onArrive?.(); stop('arrived'); }
    } catch (e: any) {
      stop(e?.message ?? 'server refused');
    } finally {
      busy = false;
    }
  }, interval);

  return { stop: () => stop('stopped by app') };
<<<<<<< HEAD
}
export function pathForUser(userId: string): LatLng[] {
  const n = [...userId].reduce((a, c) => a + c.charCodeAt(0), 0) % 3;
  const off = n * 0.0005; // users end up about 0–150 m apart, still inside the 200 m grouping radius
  return USER_PATH.map((p) => ({ lat: p.lat + off, lng: p.lng + off }));
=======
>>>>>>> 9c2b712be48dbeec0ea34cc86f08d868d900b260
}