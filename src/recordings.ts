import AsyncStorage from '@react-native-async-storage/async-storage';

/** Rekaman EVP lokal. File audio ada di documentDirectory/evp/, metadata di sini. */
export interface EvpRecording {
  id: string;
  uri: string;
  createdAt: string;
  durationMillis: number;
  /** Level puncak metering (dBFS, negatif) selama rekaman, bila tersedia. */
  peakMetering: number | null;
}

export const EVP_KEY = 'nexsense.evp.v1';
const KEY = EVP_KEY;
const MAX_RECORDINGS = 100;

export async function loadRecordings(): Promise<EvpRecording[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((r): r is EvpRecording => {
      if (!r || typeof r !== 'object') return false;
      const rec = r as Partial<EvpRecording>;
      return (
        typeof rec.id === 'string' &&
        typeof rec.uri === 'string' &&
        typeof rec.createdAt === 'string' &&
        typeof rec.durationMillis === 'number' &&
        Number.isFinite(rec.durationMillis)
      );
    });
  } catch {
    return [];
  }
}

export async function addRecording(rec: EvpRecording): Promise<EvpRecording[]> {
  const existing = await loadRecordings();
  const next = [rec, ...existing].slice(0, MAX_RECORDINGS);
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export async function removeRecording(id: string): Promise<EvpRecording[]> {
  const existing = await loadRecordings();
  const next = existing.filter((r) => r.id !== id);
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export async function clearRecordings(): Promise<void> {
  await AsyncStorage.removeItem(KEY).catch(() => undefined);
}
