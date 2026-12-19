import { StatusBar } from 'expo-status-bar';
import { Accelerometer, Barometer, Gyroscope, LightSensor, Magnetometer } from 'expo-sensors';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Baseline,
  EXPLANATIONS,
  SENSOR_LABEL,
  SENSOR_UNIT,
  SensorKey,
  computeAnomaly,
  computeBaseline,
} from './src/anomaly';
import { SessionRecord, SpikeEvent, loadSessions, saveSession, sessionToCsv } from './src/storage';
import { pickSimulatedWord } from './src/words';

const CALIBRATION_SECONDS = 30;
const SPIKE_THRESHOLD = 60;
const SPIKE_COOLDOWN_MS = 5000;
const ALL_SENSORS: SensorKey[] = ['magnetometer', 'akselerometer', 'giroskop', 'barometer', 'cahaya'];

type SensorValues = Partial<Record<SensorKey, number>>;
type Availability = Partial<Record<SensorKey, boolean>>;

function magnitude(x: number, y: number, z: number): number {
  return Math.sqrt(x * x + y * y + z * z);
}

function formatValue(key: SensorKey, value: number | undefined): string {
  if (value === undefined) return '—';
  const digits = key === 'barometer' ? 2 : key === 'cahaya' ? 0 : 2;
  return `${value.toFixed(digits)} ${SENSOR_UNIT[key]}`;
}

export default function App(): React.JSX.Element {
  const [values, setValues] = useState<SensorValues>({});
  const [available, setAvailable] = useState<Availability>({});
  const [baseline, setBaseline] = useState<Baseline | null>(null);
  const [calibrating, setCalibrating] = useState(false);
  const [calibProgress, setCalibProgress] = useState(0);
  const [spikes, setSpikes] = useState<SpikeEvent[]>([]);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [sessionActive, setSessionActive] = useState(false);
  const [simWord, setSimWord] = useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const valuesRef = useRef<SensorValues>({});
  const calibSamplesRef = useRef<Partial<Record<SensorKey, number[]>>>({});
  const lastSpikeRef = useRef(0);
  const sessionRef = useRef<{
    startedAt: string;
    peak: number;
    spikes: SpikeEvent[];
    samples: SessionRecord['samples'];
  } | null>(null);
  const simSaltRef = useRef(0);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => undefined);
    loadSessions().then(setSessions).catch(() => undefined);
  }, []);

  useEffect(() => {
    const subs: { remove: () => void }[] = [];
    let cancelled = false;

    const push = (key: SensorKey, value: number): void => {
      valuesRef.current = { ...valuesRef.current, [key]: value };
      setValues(valuesRef.current);
      if (calibSamplesRef.current[key] !== undefined) {
        calibSamplesRef.current[key]?.push(value);
      }
    };

    const setup = async (): Promise<void> => {
      const checks: [SensorKey, () => Promise<boolean>][] = [
        ['magnetometer', () => Magnetometer.isAvailableAsync()],
        ['akselerometer', () => Accelerometer.isAvailableAsync()],
        ['giroskop', () => Gyroscope.isAvailableAsync()],
        ['barometer', () => Barometer.isAvailableAsync()],
        // Sensor cahaya hanya tersedia di Android.
        ['cahaya', async () => Platform.OS === 'android' && LightSensor.isAvailableAsync()],
      ];
      const result: Availability = {};
      for (const [key, check] of checks) {
        try {
          result[key] = await check();
        } catch {
          result[key] = false;
        }
      }
      if (cancelled) return;
      setAvailable(result);

      if (result.magnetometer) {
        Magnetometer.setUpdateInterval(200);
        subs.push(Magnetometer.addListener((d) => push('magnetometer', magnitude(d.x, d.y, d.z))));
      }
      if (result.akselerometer) {
        Accelerometer.setUpdateInterval(200);
        subs.push(Accelerometer.addListener((d) => push('akselerometer', magnitude(d.x, d.y, d.z))));
      }
      if (result.giroskop) {
        Gyroscope.setUpdateInterval(200);
        subs.push(Gyroscope.addListener((d) => push('giroskop', magnitude(d.x, d.y, d.z))));
      }
      if (result.barometer) {
        Barometer.setUpdateInterval(500);
        subs.push(Barometer.addListener((d) => push('barometer', d.pressure)));
      }
      if (result.cahaya) {
        LightSensor.setUpdateInterval(300);
        subs.push(LightSensor.addListener((d) => push('cahaya', d.illuminance)));
      }
    };

    setup().catch(() => undefined);
    return () => {
      cancelled = true;
      subs.forEach((s) => s.remove());
    };
  }, []);

  const anomaly = useMemo(
    () => (baseline ? computeAnomaly(values, baseline) : { score: 0, dominant: null, zScores: {} }),
    [values, baseline],
  );

  // Catat lonjakan + cuplikan sesi.
  useEffect(() => {
    if (!baseline) return;
    const now = Date.now();
    if (anomaly.score >= SPIKE_THRESHOLD && now - lastSpikeRef.current > SPIKE_COOLDOWN_MS) {
      lastSpikeRef.current = now;
      const event: SpikeEvent = {
        at: new Date(now).toISOString(),
        score: anomaly.score,
        dominant: anomaly.dominant,
      };
      setSpikes((prev) => [event, ...prev].slice(0, 50));
      sessionRef.current?.spikes.push(event);
    }
    if (sessionRef.current) {
      sessionRef.current.peak = Math.max(sessionRef.current.peak, anomaly.score);
    }
  }, [anomaly, baseline]);

  useEffect(() => {
    if (!sessionActive) return;
    const id = setInterval(() => {
      sessionRef.current?.samples.push({
        at: new Date().toISOString(),
        score: anomaly.score,
        dominant: anomaly.dominant,
      });
    }, 2000);
    return () => clearInterval(id);
  }, [sessionActive, anomaly]);

  const startCalibration = useCallback((): void => {
    calibSamplesRef.current = {};
    ALL_SENSORS.forEach((key) => {
      if (available[key]) calibSamplesRef.current[key] = [];
    });
    setCalibrating(true);
    setCalibProgress(0);
    const started = Date.now();
    const id = setInterval(() => {
      const elapsed = (Date.now() - started) / 1000;
      setCalibProgress(Math.min(1, elapsed / CALIBRATION_SECONDS));
      if (elapsed >= CALIBRATION_SECONDS) {
        clearInterval(id);
        const result = computeBaseline(calibSamplesRef.current);
        calibSamplesRef.current = {};
        setCalibrating(false);
        if (Object.keys(result).length === 0) {
          setNotice('Kalibrasi gagal: tidak ada sensor yang memberi data cukup. Coba lagi, HP diletakkan diam.');
        } else {
          setBaseline(result);
          setSpikes([]);
          setNotice('Baseline terkunci. Skor anomali sekarang dihitung dari deviasi terhadap kondisi ruangan ini.');
        }
      }
    }, 250);
  }, [available]);

  const toggleSession = useCallback(async (): Promise<void> => {
    if (!sessionActive) {
      sessionRef.current = { startedAt: new Date().toISOString(), peak: 0, spikes: [], samples: [] };
      setSessionActive(true);
      setNotice('Sesi investigasi dimulai. Data hanya tersimpan lokal di HP ini.');
      return;
    }
    const current = sessionRef.current;
    sessionRef.current = null;
    setSessionActive(false);
    if (!current) return;
    const record: SessionRecord = {
      id: `${Date.now()}`,
      startedAt: current.startedAt,
      endedAt: new Date().toISOString(),
      peakScore: current.peak,
      spikes: current.spikes,
      samples: current.samples,
    };
    const next = await saveSession(record);
    setSessions(next);
    setNotice(`Sesi tersimpan lokal. Skor puncak ${record.peakScore}, ${record.spikes.length} lonjakan.`);
  }, [sessionActive]);

  const exportCsv = useCallback(async (session: SessionRecord): Promise<void> => {
    try {
      const uri = `${FileSystem.documentDirectory}nexsense-sesi-${session.id}.csv`;
      await FileSystem.writeAsStringAsync(uri, sessionToCsv(session));
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'text/csv' });
      } else {
        setNotice(`CSV tersimpan di ${uri}`);
      }
    } catch {
      setNotice('Ekspor CSV gagal di perangkat ini.');
    }
  }, []);

  const askSimulatedWord = useCallback((): void => {
    simSaltRef.current += 1;
    const base = valuesRef.current.magnetometer ?? valuesRef.current.akselerometer ?? 0;
    setSimWord(pickSimulatedWord(base, simSaltRef.current));
  }, []);

  const scoreColor = anomaly.score >= SPIKE_THRESHOLD ? '#f472b6' : anomaly.score >= 35 ? '#38bdf8' : '#22d3ee';

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.brand}>SCORPIO BOYZ NEX</Text>
        <Text style={styles.title}>NEXSENSE</Text>
        <Text style={styles.subtitle}>Ghost Hunt Lab — detektor anomali multi-sensor</Text>
        <Text style={styles.honest}>
          Aplikasi ini mengukur perubahan sensor HP terhadap baseline ruangan. Skor tinggi berarti
          lingkungan berubah, bukan bukti keberadaan jin atau hantu.
        </Text>

        <View style={[styles.scoreCard, { borderColor: scoreColor }]}>
          <Text style={styles.scoreLabel}>SKOR ANOMALI</Text>
          <Text style={[styles.scoreValue, { color: scoreColor }]}>{baseline ? anomaly.score : '—'}</Text>
          <Text style={styles.scoreHint}>
            {baseline
              ? anomaly.dominant
                ? `Deviasi terbesar: ${SENSOR_LABEL[anomaly.dominant]}`
                : 'Menunggu data sensor…'
              : 'Kalibrasi baseline dulu (HP diam 30 detik)'}
          </Text>
          {calibrating ? (
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.round(calibProgress * 100)}%` }]} />
            </View>
          ) : null}
          <Pressable
            style={[styles.button, calibrating && styles.buttonDisabled]}
            onPress={startCalibration}
            disabled={calibrating}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>
              {calibrating
                ? `Mengkalibrasi… ${Math.ceil(CALIBRATION_SECONDS * (1 - calibProgress))} dtk`
                : baseline
                  ? 'Kalibrasi ulang baseline'
                  : 'Kalibrasi baseline 30 detik'}
            </Text>
          </Pressable>
          <Pressable style={styles.buttonSecondary} onPress={toggleSession} accessibilityRole="button">
            <Text style={styles.buttonText}>{sessionActive ? 'Akhiri & simpan sesi' : 'Mulai sesi investigasi'}</Text>
          </Pressable>
        </View>

        {notice ? <Text style={styles.notice}>{notice}</Text> : null}

        <Text style={styles.sectionTitle}>Sensor langsung</Text>
        {ALL_SENSORS.map((key) => (
          <View key={key} style={styles.sensorRow}>
            <Text style={styles.sensorName}>{SENSOR_LABEL[key]}</Text>
            <Text style={styles.sensorValue}>
              {available[key] === false
                ? key === 'cahaya' && Platform.OS !== 'android'
                  ? 'tidak tersedia (Android saja)'
                  : 'tidak tersedia di HP ini'
                : formatValue(key, values[key])}
            </Text>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Jelaskan Ini</Text>
        <View style={styles.card}>
          {baseline && anomaly.dominant ? (
            <>
              <Text style={styles.cardTitle}>
                {SENSOR_LABEL[anomaly.dominant]} menyimpang paling jauh dari baseline. Penyebab biasa
                paling mungkin:
              </Text>
              {EXPLANATIONS[anomaly.dominant].map((line) => (
                <Text key={line} style={styles.bullet}>• {line}</Text>
              ))}
            </>
          ) : (
            <Text style={styles.bullet}>
              Setelah kalibrasi, panel ini menjelaskan penyebab biasa paling mungkin dari sensor yang
              melonjak — elektronik, gerakan HP, tekanan udara, atau cahaya berubah.
            </Text>
          )}
        </View>

        <Text style={styles.sectionTitle}>Timeline lonjakan</Text>
        <View style={styles.card}>
          {spikes.length === 0 ? (
            <Text style={styles.bullet}>Belum ada lonjakan di atas skor {SPIKE_THRESHOLD}.</Text>
          ) : (
            spikes.map((spike) => (
              <Text key={spike.at} style={styles.bullet}>
                {new Date(spike.at).toLocaleTimeString('id-ID')} — skor {spike.score}
                {spike.dominant ? ` (${SENSOR_LABEL[spike.dominant]})` : ''}
              </Text>
            ))
          )}
        </View>

        <Text style={styles.sectionTitle}>Mode simulasi bank kata</Text>
        <View style={styles.card}>
          <Text style={styles.simLabel}>
            Simulasi hiburan — kata dipilih dari bank kata berdasarkan perubahan sensor, bukan
            komunikasi roh.
          </Text>
          {simWord ? <Text style={styles.simWord}>“{simWord}”</Text> : null}
          <Pressable style={styles.button} onPress={askSimulatedWord} accessibilityRole="button">
            <Text style={styles.buttonText}>Ambil kata simulasi</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Jurnal sesi lokal</Text>
        <View style={styles.card}>
          {sessions.length === 0 ? (
            <Text style={styles.bullet}>Belum ada sesi tersimpan. Data sesi hanya ada di HP ini.</Text>
          ) : (
            sessions.map((session) => (
              <View key={session.id} style={styles.sessionRow}>
                <Text style={styles.bullet}>
                  {new Date(session.startedAt).toLocaleString('id-ID')} — puncak {session.peakScore},{' '}
                  {session.spikes.length} lonjakan
                </Text>
                <Pressable onPress={() => exportCsv(session)} accessibilityRole="button">
                  <Text style={styles.exportLink}>Ekspor CSV</Text>
                </Pressable>
              </View>
            ))
          )}
        </View>

        <Text style={styles.footer}>
          Silent. Loyal. Next. — Scorpio Boyz Nex{reduceMotion ? ' · gerak dikurangi aktif' : ''}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 20, paddingTop: 56, paddingBottom: 40 },
  brand: { color: '#38bdf8', fontSize: 12, letterSpacing: 3, fontWeight: '700' },
  title: { color: '#e0f2fe', fontSize: 40, fontWeight: '900', letterSpacing: 2, marginTop: 4 },
  subtitle: { color: '#7dd3fc', fontSize: 15, marginTop: 2 },
  honest: { color: '#94a3b8', fontSize: 13, lineHeight: 19, marginTop: 12 },
  scoreCard: {
    marginTop: 20,
    borderWidth: 1.5,
    borderRadius: 20,
    padding: 20,
    backgroundColor: '#04122b',
    alignItems: 'center',
  },
  scoreLabel: { color: '#7dd3fc', letterSpacing: 3, fontSize: 12, fontWeight: '700' },
  scoreValue: { fontSize: 84, fontWeight: '900', lineHeight: 96 },
  scoreHint: { color: '#cbd5e1', fontSize: 14, textAlign: 'center' },
  progressTrack: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0f2a4a',
    marginTop: 16,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#38bdf8' },
  button: {
    marginTop: 16,
    backgroundColor: '#0284c7',
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 22,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  buttonSecondary: {
    marginTop: 10,
    borderColor: '#38bdf8',
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 22,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#f0f9ff', fontWeight: '700', fontSize: 15 },
  notice: { color: '#a5f3fc', fontSize: 13, lineHeight: 19, marginTop: 14 },
  sectionTitle: { color: '#e0f2fe', fontSize: 18, fontWeight: '800', marginTop: 26, marginBottom: 10 },
  sensorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#123a63',
  },
  sensorName: { color: '#cbd5e1', fontSize: 15 },
  sensorValue: { color: '#38bdf8', fontSize: 15, fontWeight: '700' },
  card: { backgroundColor: '#04122b', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#123a63' },
  cardTitle: { color: '#e0f2fe', fontSize: 14, lineHeight: 20, marginBottom: 8 },
  bullet: { color: '#cbd5e1', fontSize: 14, lineHeight: 21, marginTop: 4 },
  simLabel: { color: '#fbbf24', fontSize: 13, lineHeight: 19 },
  simWord: { color: '#e0f2fe', fontSize: 34, fontWeight: '800', textAlign: 'center', marginTop: 14 },
  sessionRow: { marginTop: 8 },
  exportLink: { color: '#38bdf8', fontWeight: '700', marginTop: 2 },
  footer: { color: '#475569', fontSize: 12, textAlign: 'center', marginTop: 32 },
});
