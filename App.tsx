import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { Accelerometer, Barometer, Gyroscope, LightSensor, Magnetometer } from 'expo-sensors';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Baseline, SensorKey, computeAnomaly, computeBaseline } from './src/anomaly';
import AboutScreen from './src/screens/AboutScreen';
import CameraScreen from './src/screens/CameraScreen';
import EvpScreen from './src/screens/EvpScreen';
import JournalScreen from './src/screens/JournalScreen';
import GuideScreen from './src/screens/GuideScreen';
import LabScreen, { ALL_SENSORS, Availability, SensorHistory, SensorValues } from './src/screens/LabScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import SpiritBoxScreen from './src/screens/SpiritBoxScreen';
import {
  ONBOARDING_KEY,
  SessionRecord,
  SpikeEvent,
  loadSessions,
  saveSession,
} from './src/storage';
import { COLORS, glow } from './src/theme';

const CALIBRATION_SECONDS = 30;
const SPIKE_THRESHOLD = 60;
const SPIKE_COOLDOWN_MS = 5000;

type TabKey = 'lab' | 'kamera' | 'evp' | 'spirit' | 'kasus' | 'panduan';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'lab', label: 'Lab' },
  { key: 'kamera', label: 'Ghost Cam' },
  { key: 'evp', label: 'EVP' },
  { key: 'spirit', label: 'Spirit' },
  { key: 'kasus', label: 'Kasus' },
  { key: 'panduan', label: 'Panduan' },
];

function magnitude(x: number, y: number, z: number): number {
  return Math.sqrt(x * x + y * y + z * z);
}

export default function App(): React.JSX.Element {
  const [tab, setTab] = useState<TabKey>('lab');
  const [showAbout, setShowAbout] = useState(false);
  const [history, setHistory] = useState<SensorHistory>({});
  const [onboarded, setOnboarded] = useState<boolean | null>(null);

  const [values, setValues] = useState<SensorValues>({});
  const [available, setAvailable] = useState<Availability>({});
  const [baseline, setBaseline] = useState<Baseline | null>(null);
  const [calibrating, setCalibrating] = useState(false);
  const [calibProgress, setCalibProgress] = useState(0);
  const [spikes, setSpikes] = useState<SpikeEvent[]>([]);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [sessionActive, setSessionActive] = useState(false);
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

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => undefined);
    loadSessions().then(setSessions).catch(() => undefined);
    AsyncStorage.getItem(ONBOARDING_KEY)
      .then((v) => setOnboarded(v === 'done'))
      .catch(() => setOnboarded(true));
  }, []);

  useEffect(() => {
    const subs: { remove: () => void }[] = [];
    let cancelled = false;

    const push = (key: SensorKey, value: number): void => {
      // Guard sensor null/NaN: pembacaan tidak valid tidak masuk state,
      // baseline, maupun skor anomali.
      if (!Number.isFinite(value)) return;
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

  // Riwayat grafik live per sensor (cuplikan 500ms, 48 titik).
  useEffect(() => {
    const id = setInterval(() => {
      setHistory((prev) => {
        const next: SensorHistory = { ...prev };
        ALL_SENSORS.forEach((key) => {
          const v = valuesRef.current[key];
          if (v !== undefined && Number.isFinite(v)) {
            next[key] = [...(prev[key] ?? []), v].slice(-48);
          }
        });
        return next;
      });
    }, 500);
    return () => clearInterval(id);
  }, []);

  const recordEvent = useCallback((event: SpikeEvent): void => {
    setSpikes((prev) => [event, ...prev].slice(0, 50));
    sessionRef.current?.spikes.push(event);
  }, []);

  // Catat lonjakan sensor + skor puncak sesi.
  useEffect(() => {
    if (!baseline) return;
    const now = Date.now();
    if (anomaly.score >= SPIKE_THRESHOLD && now - lastSpikeRef.current > SPIKE_COOLDOWN_MS) {
      lastSpikeRef.current = now;
      recordEvent({
        at: new Date(now).toISOString(),
        score: anomaly.score,
        dominant: anomaly.dominant,
        kind: 'sensor',
      });
    }
    if (sessionRef.current) {
      sessionRef.current.peak = Math.max(sessionRef.current.peak, anomaly.score);
    }
  }, [anomaly, baseline, recordEvent]);

  // Cuplikan skor tiap 2 detik selama sesi (untuk CSV).
  const anomalyRef = useRef(anomaly);
  anomalyRef.current = anomaly;
  useEffect(() => {
    if (!sessionActive) return;
    const id = setInterval(() => {
      sessionRef.current?.samples.push({
        at: new Date().toISOString(),
        score: anomalyRef.current.score,
        dominant: anomalyRef.current.dominant,
      });
    }, 2000);
    return () => clearInterval(id);
  }, [sessionActive]);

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
      setNotice('Sesi investigasi dimulai. Kejadian sensor & gerakan kamera dicatat lokal di HP ini.');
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
    setNotice(`Sesi tersimpan lokal. Skor puncak ${record.peakScore}, ${record.spikes.length} kejadian. Lihat tab Kasus.`);
  }, [sessionActive]);

  const onMotionEvent = useCallback(
    (score: number): void => {
      recordEvent({ at: new Date().toISOString(), score, dominant: null, kind: 'gerakan' });
    },
    [recordEvent],
  );

  const goBack = useCallback((): void => {
    if (showAbout) setShowAbout(false);
    else setTab('lab');
  }, [showAbout]);

  // Hardware back Android: kembali ke Lab, bukan keluar dari tab mana pun.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showAbout || tab !== 'lab') {
        goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [showAbout, tab, goBack]);

  const finishOnboarding = useCallback((): void => {
    setOnboarded(true);
    AsyncStorage.setItem(ONBOARDING_KEY, 'done').catch(() => undefined);
  }, []);

  if (onboarded === null) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
      </View>
    );
  }

  if (!onboarded) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <OnboardingScreen onDone={finishOnboarding} />
      </View>
    );
  }

  return (
    <LinearGradient
      colors={[COLORS.bg, COLORS.bgMid, COLORS.bgBlue, COLORS.bg]}
      locations={[0, 0.45, 0.8, 1]}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.root}
    >
      <StatusBar style="light" />
      {showAbout || tab !== 'lab' ? (
        <View style={styles.backBar}>
          <Pressable style={styles.backBtn} onPress={goBack} accessibilityRole="button" accessibilityLabel="Kembali ke Lab">
            <Text style={styles.backText}>← Kembali</Text>
          </Pressable>
          <Text style={styles.backTitle}>
            {showAbout ? 'Tentang' : TABS.find((t) => t.key === tab)?.label}
          </Text>
        </View>
      ) : null}
      <View style={styles.body}>
        {showAbout ? (
          <AboutScreen onClose={() => setShowAbout(false)} onDataWiped={() => setSessions([])} />
        ) : tab === 'lab' ? (
          <LabScreen
            values={values}
            history={history}
            available={available}
            baseline={baseline}
            anomaly={anomaly}
            calibrating={calibrating}
            calibProgress={calibProgress}
            calibrationSeconds={CALIBRATION_SECONDS}
            spikeThreshold={SPIKE_THRESHOLD}
            spikes={spikes}
            sessionActive={sessionActive}
            notice={notice}
            reduceMotion={reduceMotion}
            onCalibrate={startCalibration}
            onToggleSession={toggleSession}
            onOpenAbout={() => setShowAbout(true)}
            onOpenGuide={() => setTab('panduan')}
            onOpenGhostCam={() => setTab('kamera')}
            onOpenSpirit={() => setTab('spirit')}
          />
        ) : tab === 'kamera' ? (
          <CameraScreen
            onMotionEvent={onMotionEvent}
            active={tab === 'kamera' && !showAbout}
            anomalyScore={baseline ? anomaly.score : null}
            emfUt={values.magnetometer ?? null}
            reduceMotion={reduceMotion}
          />
        ) : tab === 'evp' ? (
          <EvpScreen />
        ) : tab === 'spirit' ? (
          <SpiritBoxScreen values={values} anomaly={anomaly} hasBaseline={baseline !== null} />
        ) : tab === 'kasus' ? (
          <JournalScreen
            sessions={sessions}
            onDataWiped={() => setSessions([])}
            onSessionsChanged={setSessions}
          />
        ) : (
          <GuideScreen onClose={() => setTab('lab')} />
        )}
      </View>
      <View style={styles.tabBar}>
        {TABS.map((t) => {
          const active = tab === t.key && !showAbout;
          return (
            <Pressable
              key={t.key}
              style={[styles.tabItem, active && styles.tabItemActive]}
              onPress={() => {
                setShowAbout(false);
                setTab(t.key);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{t.label}</Text>
              {t.key === 'lab' && sessionActive ? <View style={styles.sessionDot} /> : null}
            </Pressable>
          );
        })}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  body: { flex: 1 },
  backBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 2 },
  backBtn: { borderWidth: 1.5, borderColor: COLORS.neon, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: 'rgba(0,229,255,0.14)', ...glow(COLORS.neon, 10, 0.7) },
  backText: { color: '#fff', fontWeight: '900', fontSize: 14 },
  backTitle: { color: '#fff', fontWeight: '900', fontSize: 17, letterSpacing: 1, textShadowColor: COLORS.neon, textShadowRadius: 8 },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 2,
    borderTopColor: COLORS.neon,
    backgroundColor: 'rgba(2,10,34,0.96)',
    paddingBottom: 12,
    paddingTop: 8,
    paddingHorizontal: 6,
    gap: 4,
    ...glow(COLORS.neon, 20, 0.55),
  },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 14 },
  tabItemActive: {
    backgroundColor: 'rgba(0,229,255,0.16)',
    borderWidth: 1.5, borderColor: COLORS.neon,
    ...glow(COLORS.neon, 14, 0.8),
  },
  tabLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
  tabLabelActive: {
    color: '#fff', textShadowColor: COLORS.neon, textShadowRadius: 10,
    textShadowOffset: { width: 0, height: 0 },
  },
  sessionDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.pink,
    marginTop: 3,
  },
});
