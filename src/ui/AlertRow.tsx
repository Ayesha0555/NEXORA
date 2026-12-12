import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { ResponderStatus } from '@/lib/api';
import type { IncomingAlert } from '@/lib/hooks';
import { ago } from '@/lib/extra';
import { Badge, BatteryPill, C, RS_META, alertState } from './kit';

export function AlertRow({
  a,
  mine,
  now,
  onPress,
  children,
}: {
  a: IncomingAlert;
  mine?: ResponderStatus;
  now: number;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  const st = alertState(a);
  const my = mine ? RS_META[mine.status] : undefined;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: C.card2,
        borderRadius: 12,
        padding: 12,
        marginTop: 8,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: C.text, fontWeight: '800', fontSize: 17 }}>{a.user_name}</Text>
        <Badge text={st.label} color={st.color} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 8, flexWrap: 'wrap' }}>
        <Text style={{ color: C.muted }}>{ago(a.triggered_at, now)}</Text>
        <BatteryPill pct={a.battery} />
        {my ? <Badge text={`You: ${my.label}`} color={my.color} /> : null}
      </View>
      {children}
    </Pressable>
  );
}
