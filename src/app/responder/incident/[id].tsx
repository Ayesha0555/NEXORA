import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { acknowledgeAlert, markAlertOpened } from '@/lib/api';
import { useIncomingAlerts } from '@/lib/hooks';
import { useMyStatuses, useNow } from '@/lib/extra';
import { useSession } from '@/lib/session';
import { AlertRow } from '@/ui/AlertRow';
import { Btn, Card, C, ErrorText, Header, Label, Screen, go } from '@/ui/kit';
import { LiveMap, MapMarker } from '@/ui/LiveMap';

const PALETTE = [C.red, C.amber, C.blue, C.green, C.purple];

export default function IncidentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useSession();
  const { alerts, loading } = useIncomingAlerts();
  const now = useNow(1000);
  const group = alerts.filter((a) => a.incident_id === id);
  const mine = useMyStatuses(group.map((a) => a.id), profile?.id);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const groupKey = group.map((a) => a.id).join(',');
  useEffect(() => {
    groupKey.split(',').filter(Boolean).forEach((aid) => markAlertOpened(aid).catch(() => {}));
  }, [groupKey]);

  const active = group.filter((a) => a.status === 'active');
  // representative location = centre of the alerts THIS responder is allowed to see
  const centre =
    active.length > 0
      ? {
          lat: active.reduce((s, a) => s + a.last_lat, 0) / active.length,
          lng: active.reduce((s, a) => s + a.last_lng, 0) / active.length,
        }
      : null;

  const markers: MapMarker[] = [
    ...active.map((a, i) => ({
      id: a.id,
      lat: a.last_lat,
      lng: a.last_lng,
      color: PALETTE[i % PALETTE.length],
      label: a.user_name,
      pulse: true,
    })),
    ...(centre && active.length > 1
      ? [{ id: 'centre', ...centre, color: '#FFFFFF', label: 'Incident centre', shape: 'diamond' as const }]
      : []),
  ];

  const ack = async (alertId: string) => {
    setBusyId(alertId);
    setErr(null);
    try {
      await acknowledgeAlert(alertId);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Screen>
      <Header title="Incident" subtitle={`${active.length} active SOS alert${active.length === 1 ? '' : 's'} grouped by proximity and time`} back />
      <LiveMap markers={markers} height={300} />
      <ErrorText text={err} />

      <Label>People in this incident</Label>
      {group.length === 0 ? (
        <Card>
          <Text style={{ color: C.muted }}>{loading ? 'Loading…' : 'No alerts in this incident are shared with you.'}</Text>
        </Card>
      ) : (
        group.map((a) => {
          const my = mine[a.id];
          const canAck = a.status === 'active' && (!my || my.status === 'notified');
          return (
            <Card key={a.id}>
              <AlertRow a={a} mine={my} now={now} onPress={() => go(`/responder/alert/${a.id}`)}>
                {canAck ? (
                  <View style={{ marginTop: 10 }}>
                    <Btn small title="Acknowledge" loading={busyId === a.id} onPress={() => ack(a.id)} />
                  </View>
                ) : null}
              </AlertRow>
            </Card>
          );
        })
      )}
    </Screen>
  );
}
