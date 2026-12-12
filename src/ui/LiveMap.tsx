import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, Text, View } from 'react-native';
import { C } from './kit';

export type MapPoint = { lat: number; lng: number };
export type MapMarker = MapPoint & {
  id: string;
  color: string;
  label?: string;
  shape?: 'dot' | 'diamond';
  pulse?: boolean;
};

function Pulse({ color, size }: { color: string; size: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(v, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2,
        borderColor: color,
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 3.2] }) }],
      }}
    />
  );
}

const PAD = 44;

/**
 * Dependency-free "radar" map: projects lat/lng onto a canvas of plain Views.
 * Works in Expo Go and on web with no API keys or native modules.
 */
export function LiveMap({
  trail = [],
  markers,
  height = 280,
  trailColor = C.red,
}: {
  trail?: MapPoint[];
  markers: MapMarker[];
  height?: number;
  trailColor?: string;
}) {
  const [w, setW] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);

  const proj = useMemo(() => {
    const t = trail.slice(-150);
    const all: MapPoint[] = [...t, ...markers];
    if (!all.length || !w) return null;
    const cLat = all.reduce((s, p) => s + p.lat, 0) / all.length;
    const kx = Math.cos((cLat * Math.PI) / 180) * 111320;
    const ky = 110540;
    const xs = all.map((p) => p.lng * kx);
    const ys = all.map((p) => p.lat * ky);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const spanX = Math.max(maxX - minX, 150);
    const spanY = Math.max(maxY - minY, 150);
    const scale = Math.min((w - 2 * PAD) / spanX, (height - 2 * PAD) / spanY);
    const mx = (minX + maxX) / 2;
    const my = (minY + maxY) / 2;
    return (p: MapPoint) => ({
      x: w / 2 + (p.lng * kx - mx) * scale,
      y: height / 2 - (p.lat * ky - my) * scale,
    });
  }, [trail, markers, w, height]);

  const segs: React.ReactNode[] = [];
  if (proj) {
    const t = trail.slice(-120).map(proj);
    for (let i = 1; i < t.length; i++) {
      const a = t[i - 1];
      const b = t[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 0.5) continue;
      segs.push(
        <View
          key={`s${i}`}
          style={{
            position: 'absolute',
            left: (a.x + b.x) / 2 - len / 2,
            top: (a.y + b.y) / 2 - 1.5,
            width: len,
            height: 3,
            borderRadius: 2,
            backgroundColor: trailColor,
            opacity: 0.25 + 0.75 * (i / t.length),
            transform: [{ rotate: `${Math.atan2(b.y - a.y, b.x - a.x)}rad` }],
          }}
        />
      );
    }
  }

  return (
    <View
      onLayout={onLayout}
      style={{
        height,
        borderRadius: 16,
        overflow: 'hidden',
        backgroundColor: '#0E1424',
        borderWidth: 1,
        borderColor: C.border,
        marginBottom: 12,
      }}
    >
      {[0.25, 0.5, 0.75].map((f) => (
        <React.Fragment key={f}>
          <View style={{ position: 'absolute', left: 0, right: 0, top: `${f * 100}%`, height: 1, backgroundColor: '#1A2238' }} />
          <View style={{ position: 'absolute', top: 0, bottom: 0, left: `${f * 100}%`, width: 1, backgroundColor: '#1A2238' }} />
        </React.Fragment>
      ))}
      <Text style={{ position: 'absolute', right: 10, top: 8, color: C.muted, fontSize: 11 }}>N ↑</Text>

      {!proj && (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: C.muted }}>Waiting for location…</Text>
        </View>
      )}

      {segs}

      {proj &&
        markers.map((m) => {
          const { x, y } = proj(m);
          const size = m.shape === 'diamond' ? 18 : 18;
          return (
            <View key={m.id} style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
              {m.pulse && <Pulse color={m.color} size={size} />}
              <View
                style={{
                  width: size,
                  height: size,
                  borderRadius: m.shape === 'diamond' ? 3 : size / 2,
                  backgroundColor: m.color,
                  borderWidth: 2,
                  borderColor: '#fff',
                  transform: [{ rotate: m.shape === 'diamond' ? '45deg' : '0deg' }],
                }}
              />
              {m.label ? (
                <View style={{ position: 'absolute', top: -24, width: 140, alignItems: 'center' }}>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: '#fff',
                      fontSize: 11,
                      fontWeight: '700',
                      backgroundColor: '#000A',
                      paddingHorizontal: 6,
                      paddingVertical: 2,
                      borderRadius: 6,
                      overflow: 'hidden',
                    }}
                  >
                    {m.label}
                  </Text>
                </View>
              ) : null}
            </View>
          );
        })}
    </View>
  );
}
