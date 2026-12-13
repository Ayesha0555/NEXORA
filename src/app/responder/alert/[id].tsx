import { markOpenedLocal } from '@/lib/alarm';
import { acknowledgeAlert, markAlertOpened, resolveSOS, setEnRoute } from '@/lib/api';
import { ago, useNow } from '@/lib/extra';
import { formatDistance, LatLng } from '@/lib/geo';
import { useAlert, useLocations, useResponderStatus } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import { RESPONDER_START, startResponderSimulator } from '@/lib/simulator';
import { supabase } from '@/lib/supabase';
import { alertState, Badge, BatteryPill, Btn, C, Card, ConfirmDialog, ErrorText, Header, Label, RS_META, Screen, Splash } from '@/ui/kit';
import { LiveMap, MapMarker } from '@/ui/LiveMap';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

export default function AlertDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [access, setAccess] = useState<'loading' | 'yes' | 'no'>('loading');

  // RLS decides: if the alert isn't visible to this account, nothing comes back
  useEffect(() => {
    let alive = true;
    supabase
      .from('alerts')
      .select('id')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => alive && setAccess(data ? 'yes' : 'no'));
    return () => {
      alive = false;
    };
  }, [id]);

  if (access === 'loading') return <Splash />;
  if (access === 'no')
    return (
      <Screen>
        <Header title="No access" back />
        <Card tone={C.red}>
          <Text style={{ fontSize: 40, marginBottom: 8 }}>🔒</Text>
          <Text style={{ color: C.text, fontSize: 18, fontWeight: '800', marginBottom: 6 }}>
            This alert isn't shared with you
          </Text>
          <Text style={{ color: C.muted, lineHeight: 20 }}>
            Only the person who sent it and their trusted contacts can see it or their location. Secondary contacts get access only after escalation.
          </Text>
        </Card>
      </Screen>
    );
  return <Body id={id} />;
}

function Body({ id }: { id: string }) {
  const { profile } = useSession();
  const alert = useAlert(id);
  const rs = useResponderStatus(id);
  const points = useLocations(id);
  const now = useNow(1000);

  // opening the alert stops the repeating notification
  useEffect(() => {
    markOpenedLocal(id);
    markAlertOpened(id).catch(() => {});
  }, [id]);

  const [ownerName, setOwnerName] = useState('…');
  const [priority, setPriority] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [arrived, setArrived] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const mine = rs.find((r) => r.responder_id === profile?.id);
  const active = alert?.status === 'active';
  const enRoute = mine?.status === 'en_route';

  const targetRef = useRef<LatLng | null>(null);
  const mineRef = useRef(mine);
  useEffect(() => {
    targetRef.current = alert ? { lat: alert.last_lat, lng: alert.last_lng } : null;
  }, [alert?.last_lat, alert?.last_lng]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    mineRef.current = mine;
  }, [mine]);

  useEffect(() => {
    if (!alert) return;
    supabase.from('profiles').select('name').eq('id', alert.user_id).maybeSingle()
      .then(({ data }) => setOwnerName(data?.name ?? 'Unknown'));
    if (profile)
      supabase.from('contacts').select('priority').eq('user_id', alert.user_id).eq('responder_id', profile.id).maybeSingle()
        .then(({ data }) => setPriority(data?.priority ?? null));
  }, [alert?.user_id, profile?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // simulated responder movement while "En route"; also resumes if the screen is reopened
  useEffect(() => {
    if (!enRoute || !active || arrived) return;
    const m = mineRef.current;
    const start = m?.lat != null && m?.lng != null ? { lat: m.lat, lng: m.lng } : undefined;
    const h = startResponderSimulator(id, () => targetRef.current, {
      start,
      onArrive: () => setArrived(true),
    });
    return () => h.stop();
  }, [enRoute, active, arrived, id]);

  if (!alert) return <Splash />;

  const st = alertState(alert);
  const status = mine?.status ?? 'notified';

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const markers: MapMarker[] = [
    { id: 'user', lat: alert.last_lat, lng: alert.last_lng, color: C.red, label: ownerName, pulse: active },
  ];
  if (mine?.lat != null && mine?.lng != null)
    markers.push({ id: 'me', lat: mine.lat, lng: mine.lng, color: C.purple, label: 'You' });

  return (
    <Screen>
      <Header title={ownerName} subtitle={`Updated ${ago(alert.last_update, now)}`} back />

      <Card tone={st.color}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Badge text={st.label} color={st.color} />
          <BatteryPill pct={alert.battery} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          {priority ? <Badge text={priority === 1 ? 'You are the primary contact' : 'You are the secondary contact'} color={C.muted} /> : null}
          {alert.escalation_level === 2 ? <Badge text="Escalated" color={C.red} /> : null}
          <Badge text={`You: ${RS_META[status].label}`} color={RS_META[status].color} />
        </View>
        {!active ? (
          <Text style={{ color: C.muted, marginTop: 10 }}>This alert has ended. Live location sharing has stopped.</Text>
        ) : null}
      </Card>

      <LiveMap trail={points} markers={markers} height={280} />

      {enRoute && mine?.distance_m != null ? (
        <Card>
          <Label>Your progress</Label>
          <Text style={{ color: C.text, fontSize: 28, fontWeight: '800' }}>{formatDistance(mine.distance_m)}</Text>
          <Text style={{ color: C.muted }}>
            {arrived ? 'You have arrived.' : `ETA ${mine.eta_min} min · simulated at 30 km/h`}
          </Text>
        </Card>
      ) : null}

      <ErrorText text={err} />

      {active ? (
        <>
          {status === 'notified' && (
            <Btn title="Acknowledge" loading={busy} onPress={() => run(() => acknowledgeAlert(id))} />
          )}
          {status === 'acknowledged' && (
            <Btn
              title="I'm on my way (En route)"
              loading={busy}
              onPress={() => run(() => setEnRoute(id, RESPONDER_START.lat, RESPONDER_START.lng))}
            />
          )}
          <Btn title="Mark resolved" kind="success" disabled={busy} onPress={() => setConfirm(true)} />
        </>
      ) : null}

      <ConfirmDialog
        visible={confirm}
        title="Mark as resolved?"
        message="This ends the alert and stops location sharing."
        confirmText="Resolve"
        onConfirm={() => {
          setConfirm(false);
          run(() => resolveSOS(id));
        }}
        onCancel={() => setConfirm(false)}
      />
    </Screen>
  );
}