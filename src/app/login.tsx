import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '@/lib/session';
import { ErrorText, goReplace } from '@/ui/kit';

// Demo only: there is no register or sign-in form. Tap a name to open that person's dashboard.
const PINK = '#D6245A';
const INK = '#1F1B2E';
const SOFT = '#6B6680';
const FIELD = '#F4F3F8';
const DEMO_PASSWORD = 'Test@1234';

type Demo = { name: string; note: string; email: string };

const PEOPLE: Demo[] = [
  { name: 'Asha', note: 'Person who needs help', email: 'user1@test.com' },
  { name: 'Meena', note: 'Person who needs help (nearby)', email: 'user2@test.com' },
];
const RESPONDERS: Demo[] = [
  { name: 'Primary', note: 'Responder', email: 'primary@test.com' },
  { name: 'Secondary', note: 'Responder', email: 'secondary@test.com' },
  { name: 'Stranger', note: 'Responder (no access)', email: 'stranger@test.com' },
];

function NameRow({ icon, d, disabled, onPress }: { icon: string; d: Demo; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        backgroundColor: FIELD,
        borderRadius: 18,
        padding: 14,
        marginBottom: 8,
        opacity: disabled ? 0.6 : pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ color: INK, fontWeight: '700' }}>{icon} {d.name}</Text>
      <Text style={{ color: SOFT, fontSize: 12, marginTop: 2 }}>{d.note}</Text>
    </Pressable>
  );
}

export default function Login() {
  const { login, profile } = useSession();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (profile) return <Redirect href={(profile.role === 'responder' ? '/responder' : '/user') as any} />;

  const open = async (email: string) => {
    setBusy(true);
    setErr(null);
    try {
      const me = await login(email, DEMO_PASSWORD);
      goReplace(me.role === 'responder' ? '/responder' : '/user');
    } catch (e: any) {
      setErr(e.message ?? 'Could not open this demo account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 28, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: 380, alignSelf: 'center' }}>
          <View style={{ alignItems: 'center', marginTop: 8, marginBottom: 24 }}>
            <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: PINK, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
              <Text style={{ color: '#fff', fontWeight: '900', fontSize: 28 }}>SOS</Text>
            </View>
            <Text style={{ color: INK, fontSize: 32, fontWeight: '800' }}>Abhaya</Text>
            <Text style={{ color: SOFT, marginTop: 4, textAlign: 'center' }}>Personal emergency SOS & trusted responder app</Text>
          </View>

          <Text style={{ color: INK, fontSize: 22, fontWeight: '800' }}>Try demo</Text>
          <Text style={{ color: SOFT, marginTop: 4, marginBottom: 16 }}>Tap a name to open their SOS dashboard.</Text>
          <ErrorText text={err} />

          <Text style={{ color: INK, fontWeight: '800', marginBottom: 8 }}>People who need help</Text>
          {PEOPLE.map((d) => (
            <NameRow key={d.email} icon="🙋‍♀️" d={d} disabled={busy} onPress={() => open(d.email)} />
          ))}

          <Text style={{ color: INK, fontWeight: '800', marginTop: 10, marginBottom: 8 }}>Responders</Text>
          {RESPONDERS.map((d) => (
            <NameRow key={d.email} icon="🛡️" d={d} disabled={busy} onPress={() => open(d.email)} />
          ))}

          {busy ? <Text style={{ color: SOFT, textAlign: 'center', marginTop: 12 }}>Opening…</Text> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
