import { Redirect, Stack } from 'expo-router';
import { View } from 'react-native';
import { useSession } from '@/lib/session';
import { useResponderAlarm } from '@/lib/alarm';
import { AlarmBanner } from '@/ui/AlarmBanner';
import { C, Splash } from '@/ui/kit';

export default function ResponderLayout() {
  const { ready, session, profile } = useSession();
  const { pending, rings } = useResponderAlarm(profile?.role === 'responder' ? profile.id : undefined);
  if (!ready) return <Splash />;
  if (!session && !profile) return <Redirect href={'/login' as any} />;
  if (!profile) return <Splash />;
  if (profile.role !== 'responder') return <Redirect href={'/user' as any} />;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }} />
      <AlarmBanner pending={pending} rings={rings} />
    </View>
  );
}
