import { useEffect, useState, useCallback } from 'react';
import { supabase } from './supabase';
import type { Alert, ResponderStatus, Incident } from './api';
import { fetchMyActiveAlert } from './api';

function listen(
  name: string,
  table: string,
  filter: string | undefined,
  onChange: (payload: any) => void
) {
  const ch = supabase
<<<<<<< HEAD
    .channel(`${name}-${Math.random().toString(36).slice(2, 8)}`)
=======
    .channel(name)
>>>>>>> 9c2b712be48dbeec0ea34cc86f08d868d900b260
    .on('postgres_changes', { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) }, onChange)
    .subscribe();
  return () => {
    supabase.removeChannel(ch);
  };
}

export function useAlert(alertId?: string | null) {
  const [alert, setAlert] = useState<Alert | null>(null);

  const load = useCallback(async () => {
    if (!alertId) return;
    const { data } = await supabase.from('alerts').select('*').eq('id', alertId).maybeSingle();
    setAlert((data as Alert) ?? null);
  }, [alertId]);

  useEffect(() => {
    if (!alertId) { setAlert(null); return; }
    load();
    return listen(`alert-${alertId}`, 'alerts', `id=eq.${alertId}`, load);
  }, [alertId, load]);

  return alert;
}

export function useMyActiveAlert(userId?: string) {
  const [alert, setAlert] = useState<Alert | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setAlert(await fetchMyActiveAlert(userId));
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    load();
    return listen(`my-alert-${userId}`, 'alerts', `user_id=eq.${userId}`, load);
  }, [userId, load]);

  return { alert, reload: load };
}

export function useLocations(alertId?: string | null) {
  const [points, setPoints] = useState<{ lat: number; lng: number; battery: number | null; ts: string }[]>([]);

  useEffect(() => {
    if (!alertId) { setPoints([]); return; }
    let active = true;
    supabase
      .from('locations')
      .select('lat,lng,battery,ts')
      .eq('alert_id', alertId)
      .order('ts', { ascending: true })
      .then(({ data }) => active && setPoints((data as any) ?? []));

    const off = listen(`loc-${alertId}`, 'locations', `alert_id=eq.${alertId}`, (p) => {
      if (p.eventType === 'INSERT') setPoints((prev) => [...prev, p.new]);
    });
    return () => { active = false; off(); };
  }, [alertId]);

  return points;
}

export function useResponderStatus(alertId?: string | null) {
  const [rows, setRows] = useState<ResponderStatus[]>([]);

  const load = useCallback(async () => {
    if (!alertId) return;
    const { data } = await supabase.from('responder_status').select('*').eq('alert_id', alertId);
    setRows((data as ResponderStatus[]) ?? []);
  }, [alertId]);

  useEffect(() => {
    if (!alertId) { setRows([]); return; }
    load();
    return listen(`rs-${alertId}`, 'responder_status', `alert_id=eq.${alertId}`, load);
  }, [alertId, load]);

  return rows;
}

export type IncomingAlert = Alert & { user_name: string };

export function useIncomingAlerts() {
  const [alerts, setAlerts] = useState<IncomingAlert[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('alerts')
      .select('*, profiles!alerts_user_id_fkey(name)')
      .order('triggered_at', { ascending: false });
    const rows = ((data as any[]) ?? []).map((a) => ({
      ...a,
      user_name: a.profiles?.name ?? 'Unknown',
    }));
    setAlerts(rows);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const offA = listen('inc-alerts', 'alerts', undefined, load);
    const offR = listen('inc-rs', 'responder_status', undefined, load);
    return () => { offA(); offR(); };
  }, [load]);

  return { alerts, loading, reload: load };
}

export function useIncident(incidentId?: string | null) {
  const [incident, setIncident] = useState<Incident | null>(null);

  const load = useCallback(async () => {
    if (!incidentId) return;
    const { data } = await supabase.from('incidents').select('*').eq('id', incidentId).maybeSingle();
    setIncident((data as Incident) ?? null);
  }, [incidentId]);

  useEffect(() => {
    if (!incidentId) { setIncident(null); return; }
    load();
    return listen(`inc-${incidentId}`, 'incidents', `id=eq.${incidentId}`, load);
  }, [incidentId, load]);

  return incident;
}

export function groupByIncident(alerts: IncomingAlert[]) {
  const map = new Map<string, IncomingAlert[]>();
  for (const a of alerts) {
    const key = a.incident_id ?? `single-${a.id}`;
    map.set(key, [...(map.get(key) ?? []), a]);
  }
  return [...map.entries()].map(([key, items]) => ({
    key,
    incidentId: items[0].incident_id,
    alerts: items,
  }));
}

export function useCountdown(deadlineIso?: string | null) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!deadlineIso) { setLeft(0); return; }
    const tick = () => setLeft(Math.max(0, Math.ceil((new Date(deadlineIso).getTime() - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [deadlineIso]);
  return left;
}