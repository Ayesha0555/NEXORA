import { supabase } from './supabase';

export type Profile = { id: string; name: string; role: 'user' | 'responder'; is_demo: boolean };

export type Account = { id: string; name: string; role: 'user' | 'responder'; email: string; is_demo: boolean };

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
    .select('id,name,role,is_demo')
    .eq('id', u.user.id)
    .single();
  if (error) throw error;
  return data as Profile;
}

/** Create a real account. The DB trigger copies name/role/phone into `profiles`. */
export async function registerAccount(p: {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: 'user' | 'responder';
}) {
  const { data, error } = await supabase.auth.signUp({
    email: p.email.trim(),
    password: p.password,
    options: { data: { name: p.name.trim(), role: p.role, phone: p.phone.trim() } },
  });
  if (error) throw error;
  if (!data.user || (data.user.identities && data.user.identities.length === 0)) {
    throw new Error('This email already has an account. Sign in instead.');
  }
  // data.session is null when "Confirm email" is ON in Supabase Auth settings
  return { signedIn: !!data.session };
}

/** Every account in the database (works before sign-in). Used by the "Try demo" list. */
export async function listAccounts(): Promise<Account[]> {
  const { data, error } = await supabase.rpc('list_accounts');
  if (error) throw new Error(error.message);
  return (data ?? []) as Account[];
}
