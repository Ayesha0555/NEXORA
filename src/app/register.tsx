import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { registerAccount } from '@/lib/auth';
import { useSession } from '@/lib/session';
import { ErrorText, go, goReplace } from '@/ui/kit';

const PINK = '#D6245A';
const INK = '#1F1B2E';
const SOFT = '#6B6680';
const FIELD = '#F4F3F8';

const phoneOk = (p: string) => /^\+?\d{10,13}$/.test(p.replace(/[\s-]/g, ''));
const emailOk = (e: string) => /^\S+@\S+\.\S+$/.test(e.trim());

export default function Register() {
  const { profile } = useSession();
  const [role, setRole] = useState<'user' | 'responder'>('user');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [needConfirm, setNeedConfirm] = useState(false);

  if (profile) return <Redirect href={(profile.role === 'responder' ? '/responder' : '/user') as any} />;

  const ok = name.trim().length >= 2 && emailOk(email) && phoneOk(phone) && password.length >= 8;

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await registerAccount({ name, email, phone, password, role });
      if (!r.signedIn) setNeedConfirm(true); // otherwise the session provider signs us in and we redirect
    } catch (e: any) {
      setErr(e.message ?? 'Could not create the account.');
    } finally {
      setBusy(false);
    }
  };

  const input = { backgroundColor: FIELD, color: INK, borderRadius: 14, padding: 14, fontSize: 16, marginBottom: 12 } as const;

  const RoleBtn = ({ value, title, note }: { value: 'user' | 'responder'; title: string; note: string }) => {
    const sel = role === value;
    return (
      <Pressable
        onPress={() => setRole(value)}
        style={{ flex: 1, padding: 12, borderRadius: 16, borderWidth: 2, borderColor: sel ? PINK : FIELD, backgroundColor: sel ? '#FDEBF1' : FIELD }}
      >
        <Text style={{ color: INK, fontWeight: '800' }}>{title}</Text>
        <Text style={{ color: SOFT, fontSize: 12, marginTop: 2 }}>{note}</Text>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 28, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: 380, alignSelf: 'center' }}>
          <Text style={{ color: INK, fontSize: 30, fontWeight: '800' }}>Create account</Text>
          <Text style={{ color: SOFT, marginTop: 4, marginBottom: 20 }}>Your details are saved securely in the database.</Text>

          <Text style={{ color: INK, fontWeight: '800', marginBottom: 8 }}>I am registering as</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18 }}>
            <RoleBtn value="user" title="🙋‍♀️ User" note="I need help (send SOS)" />
            <RoleBtn value="responder" title="🛡️ Responder" note="I help someone" />
          </View>

          <TextInput style={input} placeholder="Full name" placeholderTextColor={SOFT} value={name} onChangeText={setName} autoCapitalize="words" />
          <TextInput style={input} placeholder="Email" placeholderTextColor={SOFT} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
          <TextInput style={input} placeholder="Mobile number" placeholderTextColor={SOFT} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <TextInput style={input} placeholder="Password (min 8 characters)" placeholderTextColor={SOFT} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />

          <ErrorText text={err} />
          {needConfirm ? (
            <Text style={{ color: '#1B7F3B', marginBottom: 12 }}>
              Account created. Check your email and confirm it, then sign in.
            </Text>
          ) : null}

          <Pressable
            disabled={!ok || busy}
            onPress={submit}
            style={{ backgroundColor: PINK, borderRadius: 16, padding: 16, alignItems: 'center', opacity: !ok || busy ? 0.5 : 1 }}
          >
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{busy ? 'Creating…' : 'Register'}</Text>
          </Pressable>

          <Pressable onPress={() => goReplace('/login')} style={{ marginTop: 18, alignItems: 'center' }}>
            <Text style={{ color: SOFT }}>
              Already have an account? <Text style={{ color: PINK, fontWeight: '800' }}>Sign in</Text>
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
