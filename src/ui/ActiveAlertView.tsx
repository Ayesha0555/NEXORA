import { Alert as AlertRow, escalateToPolice, getPoliceTimeout, listResponders, notifyPoliceNow, resolveSOS, stopSharing } from '@/lib/api';
import { mmss, useNow } from '@/lib/extra';
import { formatDistance } from '@/lib/geo';
import { useCountdown, useIncident, useLocations, useResponderStatus } from '@/lib/hooks';
import { pathForUser, startUserSimulator } from '@/lib/simulator';
import { buildSmsFallback } from '@/lib/timers';
import { useEffect, useRef, useState } from 'react';
import { Modal, Text, View } from 'react-native';
import { Badge, BatteryPill, Btn, C, Card, ConfirmDialog, ErrorText, Label, RS_META, alertState } from './kit';
import { LiveMap, MapMarker } from './LiveMap';

export function ActiveAlertView({
  alert,
  userName,
  onChanged,
}: {
  alert: AlertRow;
  userName: string;
  onChanged: () => void;
}) {
  const rs = useResponderStatus(alert.id);
  const points = useLocations(alert.id);
  const incident = useIncident(alert.incident_id);
  const left = useCountdown(alert.ack_deadline);
  const [names, setNames] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<null | 'stop' | 'resolve'>(null);
  const [busy, setBusy] = useState(false);
  const [sms, setSms] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    listResponders()
      .then((r) => setNames(Object.fromEntries(r.map((x) => [x.id, x.name]))))
      .catch(() => {});
  }, []);

  // simulated GPS + battery drain; stops by itself when the server refuses (alert ended)
  useEffect(() => {
    const h = startUserSimulator(alert.id, { path: pathForUser(alert.user_id), loop: true, startBattery: alert.battery ?? 90 });
    return () => h.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alert.id]);

  const acked = rs.some((r) => r.status !== 'notified');
  const st = alertState(alert);
  const moving = rs.filter((r) => r.status === 'en_route' && r.distance_m != null);

  // 3rd tier: nobody answered after the secondary was alerted -> nearest police station
  const [policeS, setPoliceS] = useState(30);
  useEffect(() => {
    getPoliceTimeout().then(setPoliceS).catch(() => {});
  }, []);
  const policeAt =
    alert.escalation_level === 2
      ? new Date(alert.escalated_at ?? alert.ack_deadline).getTime() + policeS * 1000
      : 0;
  const policeLeft = useCountdown(policeAt ? new Date(policeAt).toISOString() : null);
  const tick = useNow(5000); // also retries a failed call every 5 s
  const policeCalled = useRef(false);
  useEffect(() => {
    if (alert.escalation_level !== 2 || acked || !policeAt || Date.now() < policeAt || policeCalled.current) return;
    policeCalled.current = true;
    escalateToPolice(alert.id)
      .then((r) => {
        if (r === 'too_early') policeCalled.current = false;
        onChanged();
      })
      .catch(() => {
        policeCalled.current = false;
      });
  }, [alert.escalation_level, alert.id, acked, policeAt, policeLeft, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  let banner = '';
  if (acked) banner = 'Help is responding.';
  else if (alert.escalation_level === 3) banner = '🚓 No response — the nearest police station has been alerted.';
  else if (alert.escalation_level === 2)
    banner = policeLeft > 0
      ? `Secondary contact alerted. Police are alerted in ${mmss(policeLeft)} if nobody responds.`
      : 'Alerting the nearest police station…';
  else banner = left > 0 ? `Waiting for your primary contact. Escalates in ${mmss(left)}` : 'Escalating to your secondary contact…';

  const markers: MapMarker[] = [
    { id: 'me', lat: alert.last_lat, lng: alert.last_lng, color: C.red, label: 'You', pulse: true },
    ...rs
      .filter((r) => r.lat != null && r.lng != null)
      .map((r) => ({
        id: r.responder_id,
        lat: r.lat as number,
        lng: r.lng as number,
        color: C.purple,
        label: names[r.responder_id] ?? 'Responder',
      })),
  ];

  // manual "Notify police" button
  const [policeMsg, setPoliceMsg] = useState(false);
  const callPolice = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await notifyPoliceNow(alert.id);
      if (r === 'no_station') setErr('No police station is set up yet.');
      else {
        setPoliceMsg(true);
        onChanged();
      }
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const run = async () => {
    const action = confirm;
    setConfirm(null);
    if (!action) return;
    setBusy(true);
    setErr(null);
    try {
      if (action === 'stop') await stopSharing(alert.id);
      else await resolveSOS(alert.id);
      onChanged();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Card tone={st.color}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Badge text={st.label} color={st.color} />
          <BatteryPill pct={alert.battery} />
        </View>
        <Text style={{ color: C.text, fontSize: 16, fontWeight: '600' }}>{banner}</Text>
        {incident && incident.alert_count > 1 ? (
          <Text style={{ color: C.amber, marginTop: 8 }}>
            ⚠ Grouped into a nearby incident ({incident.alert_count} active SOS alerts). Your alert is still tracked separately.
          </Text>
        ) : null}
      </Card>

      <LiveMap trail={points} markers={markers} height={260} />

      <Card>
        <Label>Responders</Label>
        {rs.length === 0 ? (
          <Text style={{ color: C.muted }}>Contacting your trusted contacts…</Text>
        ) : (
          rs.map((r) => {
            const meta = RS_META[r.status];
            return (
              <View key={r.id} style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: C.text, fontWeight: '700', fontSize: 16 }}>{names[r.responder_id] ?? 'Responder'}</Text>
                  <Badge text={meta.label} color={meta.color} />
                </View>
                {r.status === 'en_route' && r.distance_m != null ? (
                  <Text style={{ color: C.muted, marginTop: 2 }}>
                    {formatDistance(r.distance_m)} away · ETA {r.eta_min} min
                  </Text>
                ) : null}
              </View>
            );
          })
        )}
        {moving.length > 0 && (
          <Text style={{ color: C.green, fontWeight: '700' }}>
            Nearest: {formatDistance(Math.min(...moving.map((m) => m.distance_m as number)))}
          </Text>
        )}
      </Card>

      <ErrorText text={err} />

      {alert.escalation_level === 3 || policeMsg ? (
        <Card tone={C.green}>
          <Text style={{ color: C.text, fontWeight: '700' }}>🚓 Police has been notified.</Text>
        </Card>
      ) : (
        <Btn title="🚓 Notify police" loading={busy} onPress={callPolice} />
      )}

      <Btn title="I'm safe — Resolve" kind="success" loading={busy} onPress={() => setConfirm('resolve')} />
      <Btn title="Stop sharing location" kind="dark" disabled={busy} onPress={() => setConfirm('stop')} />
      <Btn title="Simulate data loss (SMS fallback)" kind="ghost" onPress={() => setSms(true)} />

      <ConfirmDialog
        visible={confirm === 'resolve'}
        title="Mark as resolved?"
        message="Your contacts will be told you're safe and location sharing ends."
        confirmText="Yes, I'm safe"
        onConfirm={run}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        visible={confirm === 'stop'}
        title="Stop sharing?"
        message="Responders lose access to your live location immediately. The alert ends."
        confirmText="Stop sharing"
        danger
        onConfirm={run}
        onCancel={() => setConfirm(null)}
      />

      <Modal visible={sms} transparent animationType="slide" onRequestClose={() => setSms(false)}>
        <View style={{ flex: 1, backgroundColor: '#000A', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: C.card, padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
            <Label>Simulated SMS (mobile data lost)</Label>
            <Text style={{ color: C.text, fontSize: 16, lineHeight: 22, marginBottom: 16 }}>
              {buildSmsFallback(alert.last_lat, alert.last_lng, userName, alert.battery ?? undefined)}
            </Text>
            <Btn title="Close" kind="dark" onPress={() => setSms(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}