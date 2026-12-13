import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { listAccounts, type Account } from '@/lib/auth';
import { useSession } from '@/lib/session';
import { ErrorText, go, goReplace } from '@/ui/kit';

const PINK = '#D6245A';
const INK = '#1F1B2E';
const SOFT = '#6B6680';
const FIELD = '#F4F3F8';
const DEMO_PASSWORD = 'Test@1234'; // password of the seeded demo accounts (is_demo = true)

function AccountRow({ icon, a, disabled, onPress }: { icon: string; a: Account; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: FIELD, borderRadius: 18, padding: 14, marginBottom: 8, opacity: disabled ? 0.6 : pressed ? 0.85 : 1 })}
    >
      <Text style={{ color: INK, fontWeight: '700' }}>{icon} {a.name}</Text>
      <Text style={{ color: SOFT, fontSize: 12, marginTop: 2 }}>
        {a.is_demo ? 'Demo · tap to open' : 'Registered · tap, then enter password'} · {a.email}
      </Text>
    </Pressable>
  );
}

export default function Login() {
  const { login, profile } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    listAccounts().then(setAccounts).catch(() => {});
  }, []);

  if (profile) return <Redirect href={(profile.role === 'responder' ? '/responder' : '/user') as any} />;

  const doLogin = async (e: string, p: string) => {
    setBusy(true);
    setErr(null);
    try {
      const me = await login(e, p);
      goReplace(me.role === 'responder' ? '/responder' : '/user');
    } catch (ex: any) {
      setErr(ex.message ?? 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  };

  const tap = (a: Account) => {
    if (a.is_demo) return doLogin(a.email, DEMO_PASSWORD);
    setEmail(a.email);
    setPassword('');
    setErr(null);
    setHint(`Enter ${a.name}'s password above and press Sign in.`);
  };

  const users = accounts.filter((a) => a.role === 'user');
  const responders = accounts.filter((a) => a.role === 'responder');
  const input = { backgroundColor: FIELD, color: INK, borderRadius: 14, padding: 14, fontSize: 16, marginBottom: 12 } as const;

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

          <Text style={{ color: INK, fontSize: 22, fontWeight: '800', marginBottom: 12 }}>Sign in</Text>
          <TextInput style={input} placeholder="Email" placeholderTextColor={SOFT} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
          <TextInput style={input} placeholder="Password" placeholderTextColor={SOFT} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
          {hint ? <Text style={{ color: SOFT, marginBottom: 10 }}>{hint}</Text> : null}
          <ErrorText text={err} />
          <Pressable
            disabled={busy || !email.trim() || !password}
            onPress={() => doLogin(email.trim(), password)}
            style={{ backgroundColor: PINK, borderRadius: 16, padding: 16, alignItems: 'center', opacity: busy || !email.trim() || !password ? 0.5 : 1 }}
          >
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{busy ? 'Signing in…' : 'Sign in'}</Text>
          </Pressable>
          <Pressable onPress={() => go('/register')} style={{ marginTop: 16, alignItems: 'center' }}>
            <Text style={{ color: SOFT }}>
              New here? <Text style={{ color: PINK, fontWeight: '800' }}>Create an account</Text>
            </Text>
          </Pressable>

          <Text style={{ color: INK, fontSize: 22, fontWeight: '800', marginTop: 32 }}>Try demo</Text>
          <Text style={{ color: SOFT, marginTop: 4, marginBottom: 16 }}>Accounts from the database. Newly registered people appear here too.</Text>

          <Text style={{ color: INK, fontWeight: '800', marginBottom: 8 }}>People who need help</Text>
          {users.length === 0 ? <Text style={{ color: SOFT, marginBottom: 8 }}>None yet.</Text> : null}
          {users.map((a) => (
            <AccountRow key={a.id} icon="🙋‍♀️" a={a} disabled={busy} onPress={() => tap(a)} />
          ))}

          <Text style={{ color: INK, fontWeight: '800', marginTop: 10, marginBottom: 8 }}>Responders</Text>
          {responders.length === 0 ? <Text style={{ color: SOFT, marginBottom: 8 }}>None yet.</Text> : null}
          {responders.map((a) => (
            <AccountRow key={a.id} icon="🛡️" a={a} disabled={busy} onPress={() => tap(a)} />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
