import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE, UrlTile } from 'react-native-maps';
import { C } from './kit';

// Same exports as LiveMap.tsx (the web version) so no screen needs to change.
export type MapPoint = { lat: number; lng: number };
export type MapMarker = MapPoint & {
  id: string;
  color: string;
  label?: string;
  shape?: 'dot' | 'diamond';
  pulse?: boolean;
};

const HUBBALLI = { latitude: 15.3647, longitude: 75.124 };

// Free OpenStreetMap tiles: no API key, no billing. Fine for a demo; not for heavy production use.
const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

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
  const ref = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const lastFit = useRef(0);

  const line = useMemo(
    () => trail.slice(-80).map((p) => ({ latitude: p.lat, longitude: p.lng })),
    [trail]
  );
  const points = useMemo(
    () => [...line, ...markers.map((m) => ({ latitude: m.lat, longitude: m.lng }))],
    [line, markers]
  );
  const key = markers.map((m) => `${m.id}:${m.lat.toFixed(5)},${m.lng.toFixed(5)}`).join('|');

  // keep everything in view, but at most every 2.5 s so the map does not fight the user
  useEffect(() => {
    if (!ready || points.length === 0) return;
    const now = Date.now();
    if (now - lastFit.current < 2500) return;
    lastFit.current = now;
    const first = points[0];
    const spread = points.some(
      (p) => Math.abs(p.latitude - first.latitude) > 0.0002 || Math.abs(p.longitude - first.longitude) > 0.0002
    );
    if (!spread) {
      ref.current?.animateToRegion(
        { ...first, latitudeDelta: 0.004, longitudeDelta: 0.004 },
        400
      );
    } else {
      ref.current?.fitToCoordinates(points, {
        edgePadding: { top: 70, right: 70, bottom: 70, left: 70 },
        animated: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key, line.length]);

  const start = points[0] ?? HUBBALLI;

  return (
    <View
      style={{
        height,
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: C.border,
        backgroundColor: C.card,
        marginBottom: 12,
      }}
    >
      <MapView
        ref={ref}
        style={{ flex: 1 }}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        mapType="none"
        initialRegion={{ ...start, latitudeDelta: 0.01, longitudeDelta: 0.01 }}
        onMapReady={() => setReady(true)}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}
      >
        <UrlTile urlTemplate={OSM_TILES} maximumZ={19} shouldReplaceMapContent zIndex={-1} />

        {line.length > 1 ? <Polyline coordinates={line} strokeColor={trailColor} strokeWidth={5} /> : null}

        {markers.map((m) => (
          <Marker
            key={m.id}
            coordinate={{ latitude: m.lat, longitude: m.lng }}
            anchor={{ x: 0.5, y: 0.5 }}
            title={m.label}
            tracksViewChanges={false}
          >
            <View style={{ alignItems: 'center', justifyContent: 'center', padding: 10 }}>
              {m.pulse ? (
                <View
                  style={{
                    position: 'absolute',
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: m.color,
                    opacity: 0.25,
                  }}
                />
              ) : null}
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: m.shape === 'diamond' ? 4 : 10,
                  backgroundColor: m.color,
                  borderWidth: 3,
                  borderColor: '#fff',
                  transform: [{ rotate: m.shape === 'diamond' ? '45deg' : '0deg' }],
                }}
              />
              {m.label ? (
                <View
                  style={{
                    marginTop: 4,
                    backgroundColor: '#0A0E17CC',
                    borderRadius: 8,
                    paddingHorizontal: 6,
                    paddingVertical: 2,
                  }}
                >
                  <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{m.label}</Text>
                </View>
              ) : null}
            </View>
          </Marker>
        ))}
      </MapView>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: 6, bottom: 6, backgroundColor: '#FFFFFFCC', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}
      >
        <Text style={{ fontSize: 10, color: '#333' }}>© OpenStreetMap contributors</Text>
      </View>
    </View>
  );
}
