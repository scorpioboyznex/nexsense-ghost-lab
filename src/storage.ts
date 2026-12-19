import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SensorKey } from './anomaly';

export interface SpikeEvent {
  /** ISO timestamp */
  at: string;
  score: number;
  dominant: SensorKey | null;
}

export interface SessionRecord {
  id: string;
  startedAt: string;
  endedAt: string;
  peakScore: number;
  spikes: SpikeEvent[];
  /** Cuplikan skor tiap beberapa detik selama sesi, untuk CSV. */
  samples: { at: string; score: number; dominant: SensorKey | null }[];
}

const KEY = 'nexsense.sessions.v1';
const MAX_SESSIONS = 50;

export async function loadSessions(): Promise<SessionRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SessionRecord[]) : [];
  } catch {
    return [];
  }
}

export async function saveSession(session: SessionRecord): Promise<SessionRecord[]> {
  const existing = await loadSessions();
  const next = [session, ...existing].slice(0, MAX_SESSIONS);
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export function sessionToCsv(session: SessionRecord): string {
  const lines = ['waktu,skor_anomali,sensor_dominan,jenis'];
  session.samples.forEach((s) => {
    lines.push(`${s.at},${s.score},${s.dominant ?? ''},cuplikan`);
  });
  session.spikes.forEach((s) => {
    lines.push(`${s.at},${s.score},${s.dominant ?? ''},lonjakan`);
  });
  return lines.join('\n');
}
