import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import type { ResponderStatus } from './api';

/** Re-renders every `ms` so "x seconds ago" labels stay fresh. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** This responder's own status row for each of the given alerts, live. */
export function useMyStatuses(alertIds: string[], myId?: string) {
  const [map, setMap] = useState<Record<string, ResponderStatus>>({});
  const key = alertIds.join(',');

  const load = useCallback(async () => {
    if (!myId || !key) {
      setMap({});
      return;
    }
    const { data } = await supabase
      .from('responder_status')
      .select('*')
      .eq('responder_id', myId)
      .in('alert_id', key.split(','));
    const next: Record<string, ResponderStatus> = {};
    for (const r of (data as ResponderStatus[]) ?? []) next[r.alert_id] = r;
    setMap(next);
  }, [key, myId]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel(`mystat-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'responder_status' }, load)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  return map;
}

export function ago(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return '—';
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

export function mmss(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
