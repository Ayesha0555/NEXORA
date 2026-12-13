import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Vibration } from 'react-native';
import { supabase } from './supabase';

export type PendingAlert = { alert_id: string; user_name: string };

const REPEAT_MS = 5000; // ring again every 5 seconds until the alert is opened

// alerts already opened on this device (covers secondary contacts who have no responder_status row)
const openedLocal = new Set<string>();
export const markOpenedLocal = (id: string) => {
  openedLocal.add(id);
};

function beep() {
  if (Platform.OS !== 'web') return;
  try {
    const AC = (globalThis as any).AudioContext || (globalThis as any).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 880;
    gain.gain.value = 0.15;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
    setTimeout(() => ctx.close?.(), 600);
  } catch {}
}

/**
 * Keeps notifying a responder (vibrate + beep + banner) every few seconds for every ACTIVE alert
 * visible to them (primary, or secondary after escalation) until they open it.
 * Opening the alert screen calls markOpenedLocal + mark_alert_opened -> ringing stops.
 */
export function useResponderAlarm(myId?: string) {
  const [pending, setPending] = useState<PendingAlert[]>([]);
  const [rings, setRings] = useState(0);
  const alive = useRef(true);

  const load = useCallback(async (): Promise<PendingAlert[]> => {
    if (!myId) return [];
    // RLS: responder only sees alerts shared with them (secondary sees it after escalation)
    const { data: al } = await supabase.from('alerts').select('id,user_id').eq('status', 'active');
    const alerts = ((al as any[]) ?? []).filter((a) => !openedLocal.has(a.id));
    if (!alerts.length) return [];

    const { data: rs } = await supabase
      .from('responder_status')
      .select('alert_id,status,opened_at')
      .eq('responder_id', myId)
      .in('alert_id', alerts.map((a) => a.id));
    const mine: Record<string, any> = {};
    for (const r of (rs as any[]) ?? []) mine[r.alert_id] = r;

    // ring if no row yet (secondary after escalation) OR still notified and not opened
    const waiting = alerts.filter((a) => {
      const r = mine[a.id];
      return !r || (r.status === 'notified' && !r.opened_at);
    });
    if (!waiting.length) return [];

    const { data: pr } = await supabase.from('profiles').select('id,name').in('id', waiting.map((a) => a.user_id));
    const names: Record<string, string> = {};
    for (const p of (pr as any[]) ?? []) names[p.id] = p.name;
    return waiting.map((a) => ({ alert_id: a.id, user_name: names[a.user_id] ?? 'Someone' }));
  }, [myId]);

  useEffect(() => {
    if (!myId) return;
    alive.current = true;
    const ring = async () => {
      const list = await load();
      if (!alive.current) return;
      setPending(list);
      if (list.length) {
        Vibration.vibrate([0, 500, 200, 500]);
        beep();
        setRings((n) => n + 1);
      } else {
        setRings(0);
      }
    };
    ring();
    const timer = setInterval(ring, REPEAT_MS);
    const ch = supabase
      .channel(`alarm-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'responder_status' }, ring)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'alerts' }, ring)
      .subscribe();
    return () => {
      alive.current = false;
      clearInterval(timer);
      supabase.removeChannel(ch);
      Vibration.cancel();
    };
  }, [myId, load]);

  return { pending, rings };
}