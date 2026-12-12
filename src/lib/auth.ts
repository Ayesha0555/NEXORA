import { supabase } from './supabase';

export type Profile = { id: string; name: string; role: 'user' | 'responder' };

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return getMyProfile();
}

export async function signOut() {
  await supabase.auth.signOut();
}

export async function getMyProfile(): Promise<Profile> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error('Not signed in');
  const { data, error } = await supabase
    .from('profiles')
    .select('id,name,role')
    .eq('id', u.user.id)
    .single();
  if (error) throw error;
  return data as Profile;
}