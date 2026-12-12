<<<<<<< HEAD
import { Redirect } from 'expo-router';
import { useSession } from '@/lib/session';
import { Splash } from '@/ui/kit';

export default function Index() {
  const { ready, session, profile } = useSession();
  if (!ready) return <Splash />;
  if (!session && !profile) return <Redirect href={'/login' as any} />;
  if (!profile) return <Splash />;
  return <Redirect href={(profile.role === 'responder' ? '/responder' : '/user') as any} />;
}
=======
import { useState } from 'react';
import { Text, Button, ScrollView } from 'react-native';
import { signIn } from '../lib/auth';
import { triggerSOS } from '../lib/api';
import { startUserSimulator } from '../lib/simulator';

export default function Test() {
  const [log, setLog] = useState<string[]>([]);
  const add = (s: string) => setLog((l) => [...l, s]);

  const run = async () => {
    try {
      const me = await signIn('user1@test.com', 'Test@1234');
      add(`signed in: ${me.name} (${me.role})`);
      const id = await triggerSOS(15.3647, 75.124, 90);
      add(`alert: ${id}`);
      startUserSimulator(id, {
        onTick: (p, b) => add(`${p.lat.toFixed(4)}, ${p.lng.toFixed(4)} bat ${b}%`),
        onStop: (r) => add(`sim stopped: ${r}`),
      });
    } catch (e: any) {
      add(`ERROR: ${e.message}`);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 40, paddingTop: 120 }}>
      <Button title="Test: login + SOS + simulate" onPress={run} />
      {log.map((l, i) => <Text key={i}>{l}</Text>)}
    </ScrollView>
  );
}
>>>>>>> 9c2b712be48dbeec0ea34cc86f08d868d900b260
