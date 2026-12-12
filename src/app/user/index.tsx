import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getContacts, getEscalationTimeout, listResponders, triggerSOS } from '@/lib/api';
import { useMyActiveAlert } from '@/lib/hooks';
import { pathForUser } from '@/lib/simulator';
import { startJourneyTimer, startSOSCountdown } from '@/lib/timers';
import { mmss } from '@/lib/extra';
import { useSession } from '@/lib/session';
import { ActiveAlertView } from '@/ui/ActiveAlertView';
import { Btn, Card, C, ErrorText, Header, Label, Screen, go } from '@/ui/kit';

export default function UserHome() {
  const { profile, logout } = useSession();
  const { alert, reload } = useMyActiveAlert(profile?.id);

  const [count, setCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [contacts, setContacts] = useState<{ primary?: string; secondary?: string } | null>(null);
  const [timeoutS, setTimeoutS] = useState(30);
  const [journeyLeft, setJourneyLeft] = useState<number | null>(null);

  const cancelRef = useRef<null | (() => void)>(null);
  const firing = useRef(false);
  const journeyRef = useRef<null | { confirmArrival: () => void }>(null);
  const hadAlert = useRef(false);

  // load contacts + escalation window whenever the screen is focused
  useFocusEffect(
    useCallback(() => {
      if (!profile) return;
      Promise.all([getContacts(profile.id), listResponders(), getEscalationTimeout()])
        .then(([c, r, t]) => {
          const name = (id?: string) => r.find((x) => x.id === id)?.name;
          setContacts({
            primary: name(c.find((x) => x.priority === 1)?.responder_id),
            secondary: name(c.find((x) => x.priority === 2)?.responder_id),
          });
          setTimeoutS(t);
        })
        .catch(() => {});
    }, [profile])
  );

  // tell the user when an alert ends (resolved, stopped, or ended by a responder)
  useEffect(() => {
    if (alert) hadAlert.current = true;
    else if (hadAlert.current) {
      hadAlert.current = false;
      setNotice('Alert ended. Location sharing has stopped.');
    }
  }, [alert]);

  useEffect(
    () => () => {
      cancelRef.current?.();
      journeyRef.current?.confirmArrival();
    },
    []
  );

const fire = async () => {
  if (firing.current) return;
  firing.current = true;
  try {
    const start = pathForUser(profile!.id)[0];
    await triggerSOS(start.lat, start.lng, 90);

    // add these 3 lines here
    journeyRef.current?.confirmArrival();
    journeyRef.current = null;
    setJourneyLeft(null);

    await reload();
  } catch (e: any) {
    setError(e.message);
  } finally {
    firing.current = false;
  }
};

  const begin = () => {
    if (cancelRef.current || firing.current) return;
    setError(null);
    setNotice(null);
    cancelRef.current = startSOSCountdown(5, setCount, () => {
      cancelRef.current = null;
      setCount(null);
      fire();
    });
  };

  const cancel = () => {
    cancelRef.current?.();
    cancelRef.current = null;
    setCount(null);
    setNotice('SOS cancelled. Nothing was sent.');
  };

const startJourney = (minutes: number) => {
  setNotice(null);
  journeyRef.current = startJourneyTimer(minutes, setJourneyLeft, () => {
    journeyRef.current = null;
    setJourneyLeft(null);
    begin();
    setNotice('Check-in missed. Sending SOS.');
  });
  setJourneyLeft(Math.round(minutes * 60));
};
  const arrived = () => {
    journeyRef.current?.confirmArrival();
    journeyRef.current = null;
    setJourneyLeft(null);
    setNotice("Glad you're safe. Check-in cancelled.");
  };

  const noContacts = contacts !== null && !contacts.primary;

  return (
    <Screen>
      <Header
      title={alert ? 'SOS active' : `Abhaya · Hi ${profile?.name ?? ''}`}
        subtitle={alert ? 'Your trusted contacts can see you live' : 'You are not sharing your location'}
        right={<Btn small kind="ghost" title="Sign out" onPress={logout} />}
      />

      {notice ? (
        <Card tone={C.blue}>
          <Text style={{ color: C.text }}>{notice}</Text>
        </Card>
      ) : null}
      <ErrorText text={error} />

      {alert ? (
        <ActiveAlertView alert={alert} userName={profile?.name ?? 'User'} onChanged={reload} />
      ) : (
        <>
          <View style={{ alignItems: 'center', marginVertical: 20 }}>
            <Pressable
              onPress={begin}
              disabled={noContacts}
              accessibilityRole="button"
              accessibilityLabel="Send SOS"
              style={({ pressed }) => ({
                width: 220,
                height: 220,
                borderRadius: 110,
                backgroundColor: C.red,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 8,
                borderColor: '#FF3B4733',
                opacity: noContacts ? 0.4 : pressed ? 0.85 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              })}
            >
              <Text style={{ color: '#fff', fontSize: 60, fontWeight: '900' }}>SOS</Text>
              <Text style={{ color: '#FFE', marginTop: 2 }}>Tap · 5 s to cancel</Text>
            </Pressable>
            <Text style={{ color: C.muted, marginTop: 14, textAlign: 'center', paddingHorizontal: 20 }}>
              If nobody acknowledges within {timeoutS}s, your secondary contact is alerted automatically.
            </Text>
          </View>

          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Label>Trusted contacts</Label>
              <Btn small kind="dark" title={noContacts ? 'Set up' : 'Edit'} onPress={() => go('/user/contacts')} />
            </View>
            {noContacts ? (
              <Text style={{ color: C.amber, marginBottom: 10 }}>Add your primary contact before you can send an SOS.</Text>
            ) : null}
            {([
              { slot: 1, label: 'Primary', name: contacts?.primary },
              { slot: 2, label: 'Secondary', name: contacts?.secondary },
            ] as const).map((x) => (
              <View key={x.slot} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 }}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={{ color: C.muted, fontSize: 12 }}>{x.slot} · {x.label.toUpperCase()}</Text>
                  <Text style={{ color: x.name ? C.text : C.muted, fontSize: 16 }}>
                    {contacts === null ? '…' : x.name ?? 'Not added yet'}
                  </Text>
                </View>
                <Btn
                  small
                  kind={x.name ? 'dark' : 'primary'}
                  title={x.name ? 'Replace' : `+ Add ${x.label.toLowerCase()}`}
                  onPress={() => go(`/user/add-contact?slot=${x.slot}`)}
                />
              </View>
            ))}
          </Card>

          <Card>
            <Label>Safe journey check-in</Label>
            {journeyLeft === null ? (
              <>
                <Text style={{ color: C.muted, marginBottom: 10 }}>
                  If you don't confirm arrival in time, an SOS is sent automatically.
                </Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Btn small kind="dark" title="30 s (demo)" disabled={noContacts} onPress={() => startJourney(0.5)} />
                  <Btn small kind="dark" title="5 min" disabled={noContacts} onPress={() => startJourney(5)} />
                </View>
              </>
            ) : (
              <>
                <Text style={{ color: C.text, fontSize: 28, fontWeight: '800', marginBottom: 10 }}>{mmss(journeyLeft)}</Text>
                <Btn kind="success" title="I've arrived safely" onPress={arrived} />
              </>
            )}
          </Card>
        </>
      )}

      <Modal visible={count !== null} animationType="fade" onRequestClose={cancel}>
        <View style={{ flex: 1, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700' }}>Sending SOS in</Text>
          <Text style={{ color: '#fff', fontSize: 140, fontWeight: '900', marginVertical: 12 }}>{count ?? ''}</Text>
          <Text style={{ color: '#FFE', marginBottom: 36, textAlign: 'center' }}>
            Pressed by mistake? Cancel now and nothing is sent.
          </Text>
          <Pressable
            onPress={cancel}
            style={{ backgroundColor: '#fff', borderRadius: 18, paddingVertical: 18, paddingHorizontal: 60 }}
          >
            <Text style={{ color: C.red, fontSize: 22, fontWeight: '900' }}>CANCEL</Text>
          </Pressable>
        </View>
      </Modal>
    </Screen>
  );
}
