import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { getContacts, listResponders, saveContacts } from '@/lib/api';
import { useSession } from '@/lib/session';
import { Btn, Card, C, ErrorText, Header, Label, Screen } from '@/ui/kit';

type R = { id: string; name: string };

function Picker({
  title,
  list,
  value,
  disabledId,
  onPick,
}: {
  title: string;
  list: R[];
  value: string | null;
  disabledId: string | null;
  onPick: (id: string) => void;
}) {
  return (
    <Card>
      <Label>{title}</Label>
      {list.map((r) => {
        const sel = value === r.id;
        const dis = disabledId === r.id;
        return (
          <Pressable
            key={r.id}
            disabled={dis}
            onPress={() => onPick(r.id)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 12,
              opacity: dis ? 0.35 : 1,
            }}
          >
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 11,
                borderWidth: 2,
                borderColor: sel ? C.green : C.border,
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 12,
              }}
            >
              {sel ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.green }} /> : null}
            </View>
            <Text style={{ color: C.text, fontSize: 16 }}>{r.name}</Text>
            {dis ? <Text style={{ color: C.muted, marginLeft: 8 }}>(already chosen)</Text> : null}
          </Pressable>
        );
      })}
    </Card>
  );
}

export default function Contacts() {
  const { profile } = useSession();
  const [list, setList] = useState<R[]>([]);
  const [primary, setPrimary] = useState<string | null>(null);
  const [secondary, setSecondary] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    Promise.all([listResponders(), getContacts(profile.id)])
      .then(([r, c]) => {
        setList(r);
        setPrimary(c.find((x) => x.priority === 1)?.responder_id ?? null);
        setSecondary(c.find((x) => x.priority === 2)?.responder_id ?? null);
      })
      .catch((e) => setErr(e.message));
  }, [profile]);

  const save = async () => {
    if (!profile || !primary || !secondary) return;
    setBusy(true);
    setErr(null);
    try {
      await saveContacts(profile.id, primary, secondary);
      router.back();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Header title="Trusted contacts" subtitle="Only these people can see your live location during an SOS." back />
      <Picker title="Primary — alerted first" list={list} value={primary} disabledId={secondary} onPick={setPrimary} />
      <Picker title="Secondary — alerted if no one responds" list={list} value={secondary} disabledId={primary} onPick={setSecondary} />
      <ErrorText text={err} />
      <Btn title="Save contacts" loading={busy} disabled={!primary || !secondary} onPress={save} />
    </Screen>
  );
}
