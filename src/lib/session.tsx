import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { getMyProfile, signIn, signOut, type Profile } from './auth';

type Ctx = {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  login: (email: string, password: string) => Promise<Profile>;
  logout: () => Promise<void>;
};

const SessionCtx = createContext<Ctx>({
  ready: false,
  session: null,
  profile: null,
  login: async () => {
    throw new Error('SessionProvider missing');
  },
  logout: async () => {},
});

export const useSession = () => useContext(SessionCtx);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const loadProfile = useCallback(async () => {
    try {
      setProfile(await getMyProfile());
    } catch {
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setSession(data.session);
      if (data.session) await loadProfile();
      if (alive) setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (!s) setProfile(null);
      // never await supabase calls inside this callback (can deadlock) -> defer
      else setTimeout(() => { loadProfile(); }, 0);
    });
    const app = AppState.addEventListener('change', (st) => {
      if (st === 'active') supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
      app.remove();
    };
  }, [loadProfile]);

  const login = useCallback(async (email: string, password: string) => {
    const p = await signIn(email.trim(), password);
    setProfile(p);
    return p;
  }, []);

  const logout = useCallback(async () => {
    await signOut();
    setProfile(null);
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({ ready, session, profile, login, logout }),
    [ready, session, profile, login, logout]
  );
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}
