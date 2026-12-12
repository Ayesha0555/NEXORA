import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useSession } from '@/lib/session';
import { Btn, C, ErrorText, Label, Screen, goReplace } from '@/ui/kit';

const DEMO = [
  { label: 'Asha — User', email: 'user1@test.com' },
  { label: 'Meena — User (nearby)', email: 'user2@test.com' },
  { label: 'Primary — Responder', email: 'primary@test.com' },
  { label: 'Secondary — Responder', email: 'secondary@test.com' },
  { label: 'Stranger — Responder (no access)', email: 'stranger@test.com' },
];
const DEMO_PASSWORD = 'Test@1234';

export default function Login() {
  const { login, profile } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (profile) return <Redirect href={(profile.role === 'responder' ? '/responder' : '/user') as any} />;

  const submit = async (e: string, p: string) => {
    setBusy(true);
    setErr(null);
    try {
      const me = await login(e, p);
      goReplace(me.role === 'responder' ? '/responder' : '/user');
    } catch (ex: any) {
      setErr(ex.message ?? 'Sign in failed');
    } finally {
      setBusy(false);
    }
  };

  const input = {
    backgroundColor: C.card,
    color: C.text,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    padding: 14,
    fontSize: 16,
    marginBottom: 10,
  } as const;

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginTop: 24, marginBottom: 28 }}>
        <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
          <Text style={{ color: '#fff', fontWeight: '900', fontSize: 28 }}>SOS</Text>
        </View>
     <Text style={{ color: C.text, fontSize: 32, fontWeight: '800', letterSpacing: 1 }}>Abhaya</Text>
<Text style={{ color: C.muted, marginTop: 4 }}>Personal emergency SOS & trusted responder app</Text>
      </View>

      <Label>Sign in</Label>
      <TextInput
        style={input}
        placeholder="Email"
        placeholderTextColor={C.muted}
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={input}
        placeholder="Password"
        placeholderTextColor={C.muted}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      <ErrorText text={err} />
      <Btn title="Sign in" loading={busy} disabled={!email || !password} onPress={() => submit(email, password)} />

      <View style={{ marginTop: 18 }}>
        <Label>Demo accounts (tap to sign in)</Label>
        {DEMO.map((d) => (
          <Btn key={d.email} title={d.label} kind="dark" disabled={busy} onPress={() => submit(d.email, DEMO_PASSWORD)} />
        ))}
      </View>
    </Screen>
  );
}
