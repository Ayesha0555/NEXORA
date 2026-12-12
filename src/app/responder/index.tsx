import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, TextInput, Vibration, View } from 'react-native';
import { groupByIncident, useIncomingAlerts } from '@/lib/hooks';
import { useMyStatuses, useNow } from '@/lib/extra';
import { useSession } from '@/lib/session';
import { AlertRow } from '@/ui/AlertRow';
import { Btn, Card, C, Header, Label, Screen, go } from '@/ui/kit';

export default function ResponderHome() {
  const { profile, logout } = useSession();
  const { alerts, loading } = useIncomingAlerts();
  const now = useNow(1000);
  const mine = useMyStatuses(alerts.map((a) => a.id), profile?.id);
  const [banner, setBanner] = useState<string | null>(null);
  const [probe, setProbe] = useState('');
  const seen = useRef<Set<string> | null>(null);

  // buzz + banner when a NEW active alert becomes visible to this responder
  useEffect(() => {
    if (loading) return;
    const active = alerts.filter((a) => a.status === 'active');
    if (seen.current === null) {
      seen.current = new Set(active.map((a) => a.id));
      return;
    }
    const fresh = active.filter((a) => !seen.current!.has(a.id));
    if (fresh.length) {
      Vibration.vibrate([0, 400, 200, 400]);
      setBanner(`🚨 New SOS from ${fresh.map((f) => f.user_name).join(', ')}`);
    }
    active.forEach((a) => seen.current!.add(a.id));
  }, [alerts, loading]);

  const groups = groupByIncident(alerts).filter((g) => g.alerts.some((a) => a.status === 'active'));
  const past = alerts.filter((a) => a.status !== 'active').slice(0, 8);

  return (
    <Screen>
      <Header
        title="Abhaya Responder"
        subtitle={`Signed in as ${profile?.name ?? ''}`}
        right={<Btn small kind="ghost" title="Sign out" onPress={logout} />}
      />

      {banner ? (
        <Pressable onPress={() => setBanner(null)}>
          <Card tone={C.red}>
            <Text style={{ color: C.text, fontWeight: '800' }}>{banner}</Text>
            <Text style={{ color: C.muted, marginTop: 2 }}>Tap to dismiss</Text>
          </Card>
        </Pressable>
      ) : null}

      <Label>Active alerts</Label>
      {groups.length === 0 ? (
        <Card>
          <Text style={{ color: C.muted }}>
            {loading
              ? 'Loading…'
              : 'No active alerts shared with you. When someone who trusts you sends an SOS, it appears here instantly.'}
          </Text>
        </Card>
      ) : (
        groups.map((g) => {
          const isIncident = g.alerts.length > 1 && !!g.incidentId;
          const activeCount = g.alerts.filter((a) => a.status === 'active').length;
          return (
            <Card key={g.key} tone={isIncident ? C.red : C.border}>
              {isIncident ? (
                <Pressable onPress={() => go(`/responder/incident/${g.incidentId}`)}>
                  <Text style={{ color: C.red, fontWeight: '900', fontSize: 15 }}>
                    ⚠ INCIDENT · {activeCount} active SOS alert{activeCount === 1 ? '' : 's'} nearby ›
                  </Text>
                  <Text style={{ color: C.muted, marginTop: 2 }}>One notification — each person is tracked separately.</Text>
                </Pressable>
              ) : null}
              {g.alerts.map((a) => (
                <AlertRow key={a.id} a={a} mine={mine[a.id]} now={now} onPress={() => go(`/responder/alert/${a.id}`)} />
              ))}
            </Card>
          );
        })
      )}

      {past.length > 0 && (
        <View style={{ marginTop: 8 }}>
          <Label>History</Label>
          <Card>
            {past.map((a) => (
              <AlertRow key={a.id} a={a} mine={mine[a.id]} now={now} onPress={() => go(`/responder/alert/${a.id}`)} />
            ))}
          </Card>
        </View>
      )}

      <View style={{ marginTop: 16 }}>
        <Label>Access check (privacy demo)</Label>
        <TextInput
          value={probe}
          onChangeText={setProbe}
          placeholder="Paste any alert ID"
          placeholderTextColor={C.muted}
          autoCapitalize="none"
          style={{ backgroundColor: C.card, color: C.text, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 12, marginBottom: 10 }}
        />
        <Btn kind="ghost" title="Try to open it" disabled={!probe.trim()} onPress={() => go(`/responder/alert/${probe.trim()}`)} />
      </View>
    </Screen>
  );
}
