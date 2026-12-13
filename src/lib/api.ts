import { supabase } from './supabase';

export type Alert = {
  id: string;
  user_id: string;
  status: 'active' | 'resolved' | 'stopped';
  triggered_at: string;
  ack_deadline: string;
  escalation_level: 1 | 2 | 3;
  escalated_at: string | null;
  police_responder_id: string | null;
  acknowledged_at: string | null;
  incident_id: string | null;
  last_lat: number;
  last_lng: number;
  battery: number | null;
  last_update: string;
};

export type ResponderStatus = {
  id: string;
  alert_id: string;
  responder_id: string;
  status: 'notified' | 'acknowledged' | 'en_route' | 'resolved';
  lat: number | null;
  lng: number | null;
  distance_m: number | null;
  eta_min: number | null;
  updated_at: string;
  opened_at: string | null;
};

export type Incident = {
  id: string;
  centroid_lat: number;
  centroid_lng: number;
  alert_count: number;
};

async function rpc<T = unknown>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

// ---- user actions ----
export const triggerSOS = (lat: number, lng: number, battery: number) =>
  rpc<string>('trigger_sos', { p_lat: lat, p_lng: lng, p_battery: battery });

export const pushLocation = (alertId: string, lat: number, lng: number, battery: number) =>
  rpc('push_location', { p_alert: alertId, p_lat: lat, p_lng: lng, p_battery: battery });

export const stopSharing = (alertId: string) => rpc('stop_sharing', { p_alert: alertId });

// ---- responder actions ----
export const acknowledgeAlert = (alertId: string) => rpc('acknowledge_alert', { p_alert: alertId });

export const setEnRoute = (alertId: string, lat: number, lng: number) =>
  rpc('set_en_route', { p_alert: alertId, p_lat: lat, p_lng: lng });

// ---- both ----
export const resolveSOS = (alertId: string) => rpc('resolve_sos', { p_alert: alertId });

// ---- contacts ----
export async function listResponders() {
  const { data, error } = await supabase
    .from('profiles')
    .select('id,name')
    .eq('role', 'responder');
  if (error) throw error;
  return data as { id: string; name: string }[];
}

export async function getContacts(userId: string) {
  const { data, error } = await supabase
    .from('contacts')
    .select('responder_id,priority')
    .eq('user_id', userId);
  if (error) throw error;
  return data as { responder_id: string; priority: 1 | 2 }[];
}

export async function saveContacts(userId: string, primaryId: string, secondaryId: string) {
  if (primaryId === secondaryId) throw new Error('Primary and secondary must be different');
  const del = await supabase.from('contacts').delete().eq('user_id', userId);
  if (del.error) throw del.error;
  const ins = await supabase.from('contacts').insert([
    { user_id: userId, responder_id: primaryId, priority: 1 },
    { user_id: userId, responder_id: secondaryId, priority: 2 },
  ]);
  if (ins.error) throw ins.error;
}

// ---- settings ----
export async function getEscalationTimeout(): Promise<number> {
  const { data } = await supabase
    .from('settings')
    .select('escalation_timeout_seconds')
    .eq('id', 1)
    .single();
  return data?.escalation_timeout_seconds ?? 30;
}

export async function getPoliceTimeout(): Promise<number> {
  const { data } = await supabase
    .from('settings')
    .select('police_timeout_seconds')
    .eq('id', 1)
    .single();
  return data?.police_timeout_seconds ?? 30;
}

// ---- reads used by hooks ----
export async function fetchMyActiveAlert(userId: string): Promise<Alert | null> {
  const { data } = await supabase
    .from('alerts')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle();
  return (data as Alert) ?? null;
}

// Put one responder into one slot (1 = primary, 2 = secondary) without touching the other slot.
export async function setContactSlot(userId: string, responderId: string, priority: 1 | 2) {
  const del = await supabase.from('contacts').delete().eq('user_id', userId).eq('priority', priority);
  if (del.error) throw del.error;
  const ins = await supabase.from('contacts').insert({ user_id: userId, responder_id: responderId, priority });
  if (ins.error) throw ins.error;
}

// Real (non-demo) responders for real users; demo responders only for demo users. Police stations are excluded.
export async function listPickableResponders(demo: boolean) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id,name,email')
    .eq('role', 'responder')
    .eq('is_police', false)
    .eq('is_demo', demo)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data as { id: string; name: string; email: string | null }[];
}

// Responder opened the alert -> the repeating notification stops.
export const markAlertOpened = (alertId: string) => rpc('mark_alert_opened', { p_alert: alertId });

// ---- police escalation ----
export const escalateToPolice = (alertId: string) => rpc<string>('escalate_to_police', { p_alert: alertId });

// manual "Notify police" button
export const notifyPoliceNow = (alertId: string) => rpc<string>('notify_police_now', { p_alert: alertId });