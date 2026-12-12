import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { createClient } from '@supabase/supabase-js';
import { setContactSlot } from '@/lib/api';
import { useSession } from '@/lib/session';
import { Btn, C, Card, ErrorText, Header, Label, Screen } from '@/ui/kit';

const phoneOk = (p: string) => /^\+?\d{10,13}$/.test(p.replace(/[\s-]/g, ''));
const emailOk = (e: string) => /^\S+@\S+\.\S+$/.test(e.trim());
const tempPassword = () => {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 8; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out + '#7';
};

export default function AddContact() {
  const { profile } = useSession();
  const params = useLocalSearchParams<{ slot?: string }>();
  const slot: 1 | 2 = params.slot === '2' ? 2 : 1;
  const slotName = slot === 1 ? 'primary' : 'secondary';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [made, setMade] = useState<{ email: string; password: string; name: string } | null>(null);
  const ready = name.trim().length >= 2 && emailOk(email) && phoneOk(phone);

  const input = {
    backgroundColor: C.card,
    color: C.text,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    padding: 14,
    fontSize: 16,
    marginBottom: 14,
  } as const;

  const create = async () => {
    setBusy(true);
    setErr(null);
    try {
      // A separate client that does not keep a session, so the current user stays signed in.
      const side = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL!, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const password = tempPassword();
      const { data, error } = await side.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { name: name.trim(), role: 'responder', phone: phone.trim() } },
      });
      if (error) throw error;
      if (!data.user || (data.user.identities && data.user.identities.length === 0)) {
        throw new Error('This email already has an account. Use a different email.');
      }
      // make the new responder this user's primary or secondary contact right away
      if (!profile) throw new Error('Not signed in.');
      await setContactSlot(profile.id, data.user.id, slot);
      setMade({ email: email.trim(), password, name: name.trim() });
    } catch (e: any) {
      setErr(/already/i.test(e.message ?? '') ? 'This email already has an account. Use a different email.' : e.message ?? 'Could not create the contact.');
    } finally {
      setBusy(false);
    }
  };

  if (made) {
    return (
      <Screen>
        <Header title="Contact added" subtitle={`${made.name} is now your ${slotName} contact.`} />
        <Card tone={C.green}>
          <Label>Their sign-in details</Label>
          <Text style={{ color: C.text, fontSize: 16 }}>Email: {made.email}</Text>
          <Text style={{ color: C.text, fontSize: 16, marginTop: 4 }}>Password: {made.password}</Text>
          <Text style={{ color: C.muted, marginTop: 10 }}>
            Share these with {made.name} so they can sign in as a responder and receive your SOS alerts. This password is shown only once.
          </Text>
        </Card>
        <Btn title="Done" onPress={() => router.replace('/user' as any)} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header title={`Add ${slotName} contact`} subtitle="Create a responder account for someone who is not on Abhaya yet." back />
      <Label>Name</Label>
      <TextInput style={input} placeholder="Contact name" placeholderTextColor={C.muted} value={name} onChangeText={setName} autoCapitalize="words" />
      <Label>Email</Label>
      <TextInput style={input} placeholder="contact@example.com" placeholderTextColor={C.muted} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
      <Label>Mobile number</Label>
      <TextInput style={input} placeholder="10-digit mobile number" placeholderTextColor={C.muted} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <View style={{ marginBottom: 6 }}>
        <Text style={{ color: C.muted }}>
          {`We create a responder login for them. You will get a password to give them. They become your ${slotName} contact straight away.`}
        </Text>
      </View>
      <ErrorText text={err} />
      <Btn title="Create contact" loading={busy} disabled={!ready} onPress={create} />
    </Screen>
  );
}
