import React from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PendingAlert } from '@/lib/alarm';
import { Btn, C, go } from './kit';

export function AlarmBanner({ pending, rings }: { pending: PendingAlert[]; rings: number }) {
  const insets = useSafeAreaInsets();
  if (!pending.length) return null;
  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 50,
        backgroundColor: C.red,
        paddingTop: insets.top + 10,
        paddingBottom: 12,
        paddingHorizontal: 16,
      }}
    >
      <Text style={{ color: '#fff', fontWeight: '900', fontSize: 16 }}>
        🚨 {pending.length} SOS alert{pending.length === 1 ? '' : 's'} waiting — reminder #{rings}
      </Text>
      <Text style={{ color: '#FFE', marginBottom: 8 }}>This keeps ringing until you open the alert.</Text>
      {pending.map((p) => (
        <Btn
          key={p.alert_id}
          small
          kind="dark"
          title={`Open ${p.user_name}'s SOS`}
          style={{ marginBottom: 6 }}
          onPress={() => go(`/responder/alert/${p.alert_id}`)}
        />
      ))}
    </View>
  );
}
