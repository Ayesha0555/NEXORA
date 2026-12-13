import type { Alert as AlertRow } from '@/lib/api';
import { router } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export const C = {
  bg: '#0A0E17',
  card: '#141A29',
  card2: '#1B2336',
  border: '#26304A',
  text: '#F3F6FB',
  muted: '#8F9BB5',
  red: '#FF3B47',
  amber: '#FFB020',
  green: '#2ECC71',
  blue: '#4C8DFF',
  purple: '#A78BFA',
};

// typed-routes safe navigation helpers
export const go = (path: string) => router.push(path as any);
export const goReplace = (path: string) => router.replace(path as any);

export function Screen({
  children,
  scroll = true,
}: {
  children: React.ReactNode;
  scroll?: boolean;
}) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, padding: 16 }}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Splash() {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={C.red} size="large" />
    </View>
  );
}

export function Header({
  title,
  subtitle,
  back,
  right,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  right?: React.ReactNode;
}) {
  return (
    <View style={{ marginBottom: 16 }}>
      {back && (
        <Pressable onPress={() => router.back()} hitSlop={12} style={{ marginBottom: 8 }}>
          <Text style={{ color: C.blue, fontSize: 16 }}>‹ Back</Text>
        </Pressable>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ color: C.text, fontSize: 26, fontWeight: '800' }}>{title}</Text>
          {subtitle ? <Text style={{ color: C.muted, marginTop: 2 }}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
    </View>
  );
}

export function Card({
  children,
  style,
  tone,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: string;
}) {
  return (
    <View
      style={[
        {
          backgroundColor: C.card,
          borderRadius: 16,
          padding: 14,
          marginBottom: 12,
          borderWidth: 1,
          borderColor: tone ?? C.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return (
    <Text style={{ color: C.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 6 }}>
      {String(children).toUpperCase()}
    </Text>
  );
}

type Kind = 'primary' | 'danger' | 'success' | 'ghost' | 'dark';
export function Btn({
  title,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  small,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: Kind;
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const bg: Record<Kind, string> = {
    primary: C.blue,
    danger: C.red,
    success: C.green,
    ghost: 'transparent',
    dark: C.card2,
  };
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          minHeight: small ? 38 : 52,
          paddingHorizontal: small ? 14 : 18,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: bg[kind],
          borderWidth: kind === 'ghost' ? 1 : 0,
          borderColor: C.border,
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
          marginBottom: small ? 0 : 10,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text style={{ color: kind === 'ghost' ? C.text : '#fff', fontWeight: '700', fontSize: small ? 14 : 16 }}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function Badge({ text, color }: { text: string; color: string }) {
  return (
    <View
      style={{
        backgroundColor: color + '26',
        borderColor: color,
        borderWidth: 1,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 3,
        alignSelf: 'flex-start',
      }}
    >
      <Text style={{ color, fontSize: 12, fontWeight: '800' }}>{text}</Text>
    </View>
  );
}

export const RS_META: Record<string, { label: string; color: string }> = {
  notified: { label: 'Notified', color: C.amber },
  acknowledged: { label: 'Acknowledged', color: C.blue },
  en_route: { label: 'En route', color: C.purple },
  resolved: { label: 'Resolved', color: C.green },
};

export function alertState(a: Pick<AlertRow, 'status' | 'escalation_level' | 'acknowledged_at'>) {
  if (a.status === 'resolved') return { label: 'RESOLVED', color: C.green };
  if (a.status === 'stopped') return { label: 'SHARING STOPPED', color: C.muted };
  if (a.escalation_level === 3) return { label: 'POLICE ALERTED', color: C.red };
  if (a.acknowledged_at) return { label: 'ACKNOWLEDGED', color: C.blue };
  return { label: 'ACTIVE', color: C.red };
}

export function BatteryPill({ pct }: { pct: number | null | undefined }) {
  if (pct == null) return null;
  const color = pct < 20 ? C.red : pct < 50 ? C.amber : C.green;
  return <Badge text={`🔋 ${pct}%`} color={color} />;
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmText,
  danger,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmText: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <Text style={{ color: C.text, fontSize: 20, fontWeight: '800', marginBottom: 8 }}>{title}</Text>
          <Text style={{ color: C.muted, marginBottom: 18, lineHeight: 20 }}>{message}</Text>
          <Btn title={confirmText} kind={danger ? 'danger' : 'success'} onPress={onConfirm} />
          <Btn title="Cancel" kind="ghost" onPress={onCancel} />
        </View>
      </View>
    </Modal>
  );
}

export function ErrorText({ text }: { text?: string | null }) {
  if (!text) return null;
  return <Text style={{ color: C.red, marginBottom: 10 }}>{text}</Text>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#000A', justifyContent: 'center', padding: 24 },
  dialog: { backgroundColor: C.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: C.border },
});
