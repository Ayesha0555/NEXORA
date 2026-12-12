import { Redirect, Stack } from 'expo-router';
import { useSession } from '@/lib/session';
import { C, Splash } from '@/ui/kit';

export default function UserLayout() {
  const { ready, session, profile } = useSession();
  if (!ready) return <Splash />;
  if (!session && !profile) return <Redirect href={'/login' as any} />;
  if (!profile) return <Splash />;
  if (profile.role !== 'user') return <Redirect href={'/responder' as any} />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }} />;
}
