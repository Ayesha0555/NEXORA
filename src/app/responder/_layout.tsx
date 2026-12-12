import { Redirect, Stack } from 'expo-router';
import { useSession } from '@/lib/session';
import { C, Splash } from '@/ui/kit';

export default function ResponderLayout() {
  const { ready, session, profile } = useSession();
  if (!ready) return <Splash />;
  if (!session && !profile) return <Redirect href={'/login' as any} />;
  if (!profile) return <Splash />;
  if (profile.role !== 'responder') return <Redirect href={'/user' as any} />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }} />;
}
