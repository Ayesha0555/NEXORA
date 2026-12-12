import React, { useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { C } from './kit';

// Real street map for the browser version (Leaflet + free OpenStreetMap tiles, no API key).
export type MapPoint = { lat: number; lng: number };
export type MapMarker = MapPoint & {
  id: string;
  color: string;
  label?: string;
  shape?: 'dot' | 'diamond';
  pulse?: boolean;
};

const HTML = `<!doctype html><html><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<style>
html,body,#m{height:100%;margin:0;background:#E9EEF7}
.lbl{background:#0A0E17cc;color:#fff;border:0;border-radius:6px;padding:1px 6px;font:700 11px system-ui;box-shadow:none}
.leaflet-tooltip-bottom:before{display:none}
</style></head><body><div id="m"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
var map = L.map('m').setView([15.3647, 75.124], 14);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19, attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);
var layer = L.layerGroup().addTo(map);
var lastFit = 0;
function render(d) {
  layer.clearLayers();
  var pts = [];
  if (d.trail.length > 1) {
    L.polyline(d.trail.map(function (p) { return [p.lat, p.lng]; }), { color: d.trailColor, weight: 5, opacity: 0.85 }).addTo(layer);
  }
  d.trail.forEach(function (p) { pts.push([p.lat, p.lng]); });
  d.markers.forEach(function (m) {
    var diamond = m.shape === 'diamond';
    var html = '<div style="position:relative;width:20px;height:20px">' +
      (m.pulse ? '<div style="position:absolute;left:-10px;top:-10px;width:40px;height:40px;border-radius:50%;background:' + m.color + ';opacity:.25"></div>' : '') +
      '<div style="width:20px;height:20px;box-sizing:border-box;border:3px solid #fff;background:' + m.color +
      ';border-radius:' + (diamond ? '4px' : '50%') + ';transform:rotate(' + (diamond ? 45 : 0) + 'deg)"></div></div>';
    var mk = L.marker([m.lat, m.lng], { icon: L.divIcon({ html: html, className: '', iconSize: [20, 20], iconAnchor: [10, 10] }) }).addTo(layer);
    if (m.label) mk.bindTooltip(m.label, { permanent: true, direction: 'bottom', className: 'lbl', offset: [0, 10] });
    pts.push([m.lat, m.lng]);
  });
  var now = Date.now();
  if (pts.length && now - lastFit > 2500) {
    lastFit = now;
    var b = L.latLngBounds(pts);
    if (b.getSouthWest().distanceTo(b.getNorthEast()) < 30) map.setView(b.getCenter(), 17, { animate: true });
    else map.fitBounds(b, { padding: [50, 50], maxZoom: 18, animate: true });
  }
}
window.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'live-map') {
    render(e.data.payload);
    parent.postMessage({ type: 'live-map-ack' }, '*');
  }
});
</script></body></html>`;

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
  const frame = useRef<HTMLIFrameElement | null>(null);
  const payload = useMemo(
    () => ({ trail: trail.slice(-80), markers, trailColor }),
    [trail, markers, trailColor]
  );

  // send the data to the map; retry until the map page confirms it received it
  useEffect(() => {
    let acked = false;
    const onMsg = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow && e.data?.type === 'live-map-ack') acked = true;
    };
    window.addEventListener('message', onMsg);
    const send = () => frame.current?.contentWindow?.postMessage({ type: 'live-map', payload }, '*');
    send();
    const retry = setInterval(() => {
      if (acked) clearInterval(retry);
      else send();
    }, 400);
    return () => {
      clearInterval(retry);
      window.removeEventListener('message', onMsg);
    };
  }, [payload]);

  return (
    <View
      style={{
        height,
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: C.border,
        marginBottom: 12,
      }}
    >
      {React.createElement('iframe', {
        ref: frame,
        srcDoc: HTML,
        title: 'Live map',
        style: { border: 0, width: '100%', height: '100%' },
      })}
    </View>
  );
}
