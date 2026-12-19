import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SensorKey } from './anomaly';

export interface SpikeEvent {
  /** ISO timestamp */
  at: string;
  score: number;
  dominant: SensorKey | null;
  /** 'sensor' = lonjakan skor anomali, 'gerakan' = deteksi gerakan kamera. */
  kind?: 'sensor' | 'gerakan';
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
    lines.push(`${s.at},${s.score},${s.dominant ?? ''},${s.kind === 'gerakan' ? 'gerakan_kamera' : 'lonjakan'}`);
  });
  return lines.join('\n');
}

/** Ringkasan sesi teks untuk dibagikan (jujur, tanpa klaim paranormal). */
export function sessionSummary(session: SessionRecord): string {
  const start = new Date(session.startedAt);
  const end = new Date(session.endedAt);
  const durasiDetik = Math.max(0, Math.round((end.getTime() - start.getTime()) / 1000));
  const menit = Math.floor(durasiDetik / 60);
  const detik = durasiDetik % 60;
  const gerakan = session.spikes.filter((s) => s.kind === 'gerakan').length;
  const sensor = session.spikes.length - gerakan;
  return [
    'NEXSENSE — Ghost Hunt Lab (Scorpio Boyz Nex)',
    `Sesi: ${start.toLocaleString('id-ID')}`,
    `Durasi: ${menit} menit ${detik} detik`,
    `Skor anomali puncak: ${session.peakScore}/100`,
    `Lonjakan sensor: ${sensor} · Kejadian gerakan kamera: ${gerakan}`,
    'Catatan: skor mengukur perubahan sensor terhadap baseline ruangan, bukan bukti keberadaan jin/hantu.',
  ].join('\n');
}
