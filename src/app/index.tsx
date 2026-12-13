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
