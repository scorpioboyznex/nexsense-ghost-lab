import { useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, Vibration, View } from 'react-native';
import {
  AnomalyResult,
  Baseline,
  EXPLANATIONS,
  SENSOR_LABEL,
  SENSOR_UNIT,
  SensorKey,
} from '../anomaly';
import { K2Lights, Radar, RadarBlip, Sparkline } from '../components/Instruments';
import { HeroButton, NeonPanel, NeonTitle } from '../components/Neon';
import { SCORE_EXPLAIN, SENSOR_INFO } from '../sensorInfo';
import type { SpikeEvent } from '../storage';
import { COLORS, glow, ui } from '../theme';

export type SensorValues = Partial<Record<SensorKey, number>>;
export type Availability = Partial<Record<SensorKey, boolean>>;
export type SensorHistory = Partial<Record<SensorKey, number[]>>;

export const ALL_SENSORS: SensorKey[] = [
  'magnetometer',
  'akselerometer',
  'giroskop',
  'barometer',
  'cahaya',
];

const SENSOR_ANGLE: Record<SensorKey, number> = {
  magnetometer: 0,
  akselerometer: 72,
  giroskop: 144,
  barometer: 216,
  cahaya: 288,
};

function formatValue(key: SensorKey, value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return '—';
  const digits = key === 'cahaya' ? 0 : key === 'barometer' ? 1 : 2;
  return `${value.toFixed(digits)} ${SENSOR_UNIT[key]}`;
}

interface Props {
  values: SensorValues;
  history: SensorHistory;
  available: Availability;
  baseline: Baseline | null;
  anomaly: AnomalyResult;
  calibrating: boolean;
  calibProgress: number;
  calibrationSeconds: number;
  spikeThreshold: number;
  spikes: SpikeEvent[];
  sessionActive: boolean;
  notice: string | null;
  reduceMotion: boolean;
  onCalibrate: () => void;
  onToggleSession: () => void;
  onOpenAbout: () => void;
  onOpenGuide: () => void;
  onOpenGhostCam: () => void;
  onOpenSpirit: () => void;
}

export default function LabScreen(props: Props): React.JSX.Element {
  const { anomaly, baseline, spikeThreshold } = props;
  const [openInfo, setOpenInfo] = useState<SensorKey | 'skor' | null>(null);
  const [remOn, setRemOn] = useState(false);
  const [remThreshold, setRemThreshold] = useState(60);
  const [remCount, setRemCount] = useState(0);
  const lastAlarmRef = useRef(0);
  const alarmPlayer = useAudioPlayer(require('../../assets/alarm.wav'));

  // REM Pod alarm: bunyi + getar saat skor melewati ambang sensitivitas.
  useEffect(() => {
    if (!remOn || !baseline) return;
    const now = Date.now();
    if (anomaly.score >= remThreshold && now - lastAlarmRef.current > 6000) {
      lastAlarmRef.current = now;
      setRemCount((c) => c + 1);
      Vibration.vibrate([0, 250, 120, 250]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
      try {
        alarmPlayer.seekTo(0);
        alarmPlayer.play();
      } catch {
        // Audio gagal — getaran tetap jalan.
      }
    }
  }, [anomaly.score, remOn, remThreshold, baseline, alarmPlayer]);

  const blips: RadarBlip[] = props.spikes.slice(0, 12).map((s, i) => ({
    radius: s.score / 100,
    angle: s.dominant ? SENSOR_ANGLE[s.dominant] : 180,
    age: i / 12,
  }));

  const magDeviation =
    baseline?.magnetometer && props.values.magnetometer !== undefined
      ? Math.abs(props.values.magnetometer - baseline.magnetometer.mean)
      : null;

  const geoHistory = props.history.akselerometer ?? [];
  const geoPeak = geoHistory.length ? Math.max(...geoHistory.map((v) => Math.abs(v - 1))) : 0;

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <Text style={ui.brand}>SCORPIO BOYZ NEX · GHOST HUNT LAB</Text>
      <NeonTitle>NEXSENSE</NeonTitle>
      <Text style={styles.heroSub}>
        Instrumen investigasi anomali. Angka di layar ini sensor asli HP lo — bukan detektor jin,
        bukan bukti hantu.
      </Text>
      <View style={styles.heroLinks}>
        <Pressable onPress={props.onOpenGuide} accessibilityRole="button">
          <Text style={ui.link}>Panduan lengkap →</Text>
        </Pressable>
        <Pressable onPress={props.onOpenAbout} accessibilityRole="button">
          <Text style={ui.link}>Tentang & etika →</Text>
        </Pressable>
      </View>

      {/* Bintang utama: Ghost Cam */}
      <HeroButton
        label="◉ BUKA GHOST CAM"
        sub="KAMERA SLS · HUD LIVE · FIGUR GERAKAN"
        onPress={props.onOpenGhostCam}
      />
      <HeroButton
        label="SPIRIT BOX"
        sub="SWEEP AUDIO · 575 KATA INDONESIA"
        onPress={props.onOpenSpirit}
        colors={['#ff2e88', '#7c4dff', '#1a0b4d']}
        glowColor={COLORS.pink}
      />

      {/* Radar + skor */}
      <NeonPanel style={styles.radarPanel}>
        <View style={styles.radarTilt}>
          <Radar
            score={baseline ? anomaly.score : null}
            blips={blips}
            reduceMotion={props.reduceMotion}
          />
        </View>
        <Text style={styles.radarHint}>
          {baseline
            ? anomaly.dominant
              ? `Deviasi terbesar: ${SENSOR_LABEL[anomaly.dominant]} · titik merah muda = lonjakan tercatat (jarak dari pusat = skor, arah = sensor)`
              : 'Menunggu data sensor…'
            : 'Radar aktif setelah kalibrasi baseline 30 detik'}
        </Text>
        <Pressable
          onPress={() => setOpenInfo(openInfo === 'skor' ? null : 'skor')}
          accessibilityRole="button"
        >
          <Text style={ui.link}>? Skor ini artinya apa</Text>
        </Pressable>
        {openInfo === 'skor' ? <Text style={styles.infoText}>{SCORE_EXPLAIN}</Text> : null}
        {props.calibrating ? (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.round(props.calibProgress * 100)}%` }]} />
          </View>
        ) : null}
        <Pressable
          style={[ui.button, props.calibrating && ui.buttonDisabled]}
          onPress={props.onCalibrate}
          disabled={props.calibrating}
          accessibilityRole="button"
        >
          <Text style={ui.buttonText}>
            {props.calibrating
              ? `Mengkalibrasi… ${Math.ceil(props.calibrationSeconds * (1 - props.calibProgress))} dtk — jangan sentuh HP`
              : baseline
                ? 'Kalibrasi ulang baseline'
                : 'Kalibrasi baseline 30 detik'}
          </Text>
        </Pressable>
        <Pressable style={ui.buttonSecondary} onPress={props.onToggleSession} accessibilityRole="button">
          <Text style={ui.buttonText}>
            {props.sessionActive ? '● Akhiri & simpan sesi ke berkas kasus' : 'Mulai sesi investigasi'}
          </Text>
        </Pressable>
      </NeonPanel>

      {props.notice ? <Text style={ui.notice}>{props.notice}</Text> : null}

      {/* EMF K2 */}
      <Text style={ui.sectionTitle}>EMF Meter — lampu K2</Text>
      <View style={styles.panel}>
        <K2Lights deviationUt={magDeviation} />
        <Text style={styles.panelExplain}>
          Lima lampu menyala bertingkat mengikuti deviasi medan magnet dari baseline ruangan:
          hijau tenang, kuning sedang, merah sangat kuat. Dekatkan HP ke speaker/kulkas untuk
          melihatnya naik — itu elektronik, bukan entitas.
        </Text>
      </View>

      {/* REM Pod */}
      <Text style={ui.sectionTitle}>REM Pod — alarm jaga</Text>
      <View style={styles.panel}>
        <Text style={styles.panelExplain}>
          Mode jaga: letakkan HP diam, alarm bunyi + getar bila skor anomali melewati ambang.
          Berguna saat lo meninggalkan HP di ruangan dan menunggu perubahan. Alarm berbunyi karena
          sensor berubah — penyebab biasanya tetap fisik (elektronik, getaran, cahaya).
        </Text>
        <View style={styles.chipRow}>
          {[40, 60, 80].map((t) => (
            <Pressable
              key={t}
              style={[styles.chip, remThreshold === t && styles.chipActive]}
              onPress={() => setRemThreshold(t)}
              accessibilityRole="button"
            >
              <Text style={[styles.chipText, remThreshold === t && styles.chipTextActive]}>
                Ambang {t}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable
          style={remOn ? ui.buttonDanger : ui.button}
          onPress={() => {
            setRemOn((v) => !v);
            setRemCount(0);
          }}
          accessibilityRole="button"
        >
          <Text style={ui.buttonText}>
            {remOn ? `REM aktif — alarm berbunyi ${remCount}× · matikan` : 'Aktifkan REM Pod'}
          </Text>
        </Pressable>
        {!baseline && remOn ? (
          <Text style={ui.warnLabel}>Kalibrasi baseline dulu agar skor (dan alarm) bisa dihitung.</Text>
        ) : null}
      </View>

      {/* Geophone */}
      <Text style={ui.sectionTitle}>Geophone — getaran permukaan</Text>
      <View style={styles.panel}>
        <Sparkline data={geoHistory} color={COLORS.amber} height={56} />
        <Text style={styles.panelExplain}>
          Grafik getaran dari akselerometer. Letakkan HP rata di meja/lantai: garis datar berarti
          permukaan tenang. Puncak getaran terakhir: {geoPeak.toFixed(3)} g di atas gravitasi.
          Langkah kaki, kendaraan lewat, dan mesin cuci semuanya terbaca di sini.
        </Text>
      </View>

      {/* Panel per sensor */}
      <Text style={ui.sectionTitle}>Instrumen sensor — ketuk ? untuk penjelasan</Text>
      {ALL_SENSORS.map((key) => {
        const info = SENSOR_INFO[key];
        const value = props.values[key];
        const unavailable = props.available[key] === false;
        const open = openInfo === key;
        return (
          <View key={key} style={styles.sensorPanel}>
            <View style={styles.sensorHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sensorInstrument}>{info.instrument}</Text>
                <Text style={styles.sensorNormal}>{info.normalRange}</Text>
              </View>
              <Text style={styles.sensorBig}>
                {unavailable
                  ? key === 'cahaya' && Platform.OS !== 'android'
                    ? 'Android saja'
                    : 'tidak ada'
                  : formatValue(key, value)}
              </Text>
              <Pressable
                style={styles.infoBtn}
                onPress={() => setOpenInfo(open ? null : key)}
                accessibilityRole="button"
                accessibilityLabel={`Penjelasan ${info.instrument}`}
              >
                <Text style={styles.infoBtnText}>?</Text>
              </Pressable>
            </View>
            {!unavailable ? <Sparkline data={props.history[key] ?? []} height={40} /> : null}
            {!unavailable && value !== undefined ? (
              <Text style={styles.interpret}>{info.interpret(value)}</Text>
            ) : null}
            {open ? (
              <View style={styles.infoBox}>
                <Text style={styles.infoText}>{info.what}</Text>
                <Text style={styles.infoText}>{info.unitExplain}</Text>
                <Text style={styles.infoText}>Rentang normal: {info.normalRange}</Text>
                <Text style={[styles.infoText, { fontWeight: '700', color: COLORS.cyanSoft }]}>
                  Kalau angka ini melonjak, penyebab biasa paling mungkin:
                </Text>
                {EXPLANATIONS[key].map((line) => (
                  <Text key={line} style={styles.infoText}>• {line}</Text>
                ))}
              </View>
            ) : null}
          </View>
        );
      })}

      {/* Jelaskan Ini */}
      <Text style={ui.sectionTitle}>Jelaskan Ini</Text>
      <View style={styles.panel}>
        {baseline && anomaly.dominant ? (
          <>
            <Text style={ui.cardTitle}>
              {SENSOR_LABEL[anomaly.dominant]} menyimpang paling jauh dari baseline. Penyebab biasa
              paling mungkin:
            </Text>
            {EXPLANATIONS[anomaly.dominant].map((line) => (
              <Text key={line} style={ui.bullet}>• {line}</Text>
            ))}
          </>
        ) : (
          <Text style={ui.bullet}>
            Setelah kalibrasi, panel ini menjelaskan penyebab biasa paling mungkin dari sensor yang
            melonjak — elektronik, gerakan HP, tekanan udara, atau cahaya berubah.
          </Text>
        )}
      </View>

      {/* Timeline */}
      <Text style={ui.sectionTitle}>Timeline kejadian</Text>
      <View style={styles.panel}>
        {props.spikes.length === 0 ? (
          <Text style={ui.bullet}>
            Belum ada lonjakan di atas skor {spikeThreshold} atau kejadian gerakan kamera.
          </Text>
        ) : (
          props.spikes.map((spike, i) => (
            <Text key={`${spike.at}-${i}`} style={ui.bullet}>
              {new Date(spike.at).toLocaleTimeString('id-ID')} —{' '}
              {spike.kind === 'gerakan'
                ? `gerakan kamera terdeteksi (skor ${spike.score})`
                : `skor ${spike.score}${spike.dominant ? ` (${SENSOR_LABEL[spike.dominant]})` : ''}`}
            </Text>
          ))
        )}
      </View>

      <Text style={ui.footer}>
        Silent. Loyal. Next. — Scorpio Boyz Nex
        {props.reduceMotion ? ' · gerak dikurangi aktif (radar diam)' : ''}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  heroTitle: { color: COLORS.text, fontSize: 44, fontWeight: '900', letterSpacing: 3, marginTop: 2 },
  heroSub: { color: COLORS.body, fontSize: 14, lineHeight: 20, marginTop: 4 },
  heroLinks: { flexDirection: 'row', gap: 22, marginTop: 8 },
  radarPanel: { marginTop: 20, alignItems: 'center' },
  radarTilt: {
    transform: [{ perspective: 700 }, { rotateX: '14deg' }],
    borderRadius: 999,
    ...glow(COLORS.neon, 30, 0.75),
  },
  radarHint: { color: COLORS.body, fontSize: 13, textAlign: 'center', marginTop: 10, lineHeight: 18 },
  progressTrack: {
    width: '100%', height: 8, borderRadius: 4, backgroundColor: '#0f2a4a', marginTop: 16, overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: COLORS.cyan },
  panel: {
    backgroundColor: COLORS.card, borderRadius: 20, padding: 16,
    borderWidth: 1.5, borderColor: COLORS.border, borderTopColor: COLORS.borderBright,
    ...glow(COLORS.electric, 16, 0.45),
  },
  panelExplain: { color: COLORS.body, fontSize: 13, lineHeight: 19, marginTop: 8 },
  chipRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  chip: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 999,
    paddingVertical: 8, paddingHorizontal: 16,
  },
  chipActive: { backgroundColor: '#0369c9', borderColor: COLORS.neon, ...glow(COLORS.neon, 12, 0.8) },
  chipText: { color: COLORS.muted, fontWeight: '700', fontSize: 13 },
  chipTextActive: { color: '#f0f9ff' },
  sensorPanel: {
    backgroundColor: COLORS.card, borderRadius: 20, padding: 16, marginTop: 12,
    borderWidth: 1.5, borderColor: COLORS.border, borderTopColor: COLORS.borderBright,
    ...glow(COLORS.electric, 14, 0.4),
  },
  sensorHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  sensorInstrument: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  sensorNormal: { color: COLORS.muted, fontSize: 12, lineHeight: 16, marginTop: 2 },
  sensorBig: { color: COLORS.neon, fontSize: 22, fontWeight: '900', textShadowColor: COLORS.neon, textShadowRadius: 12, textShadowOffset: { width: 0, height: 0 } },
  infoBtn: {
    width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: COLORS.cyan,
    alignItems: 'center', justifyContent: 'center',
  },
  infoBtnText: { color: COLORS.cyan, fontWeight: '900', fontSize: 15 },
  interpret: { color: COLORS.cyanSoft, fontSize: 13, lineHeight: 18, marginTop: 6 },
  infoBox: {
    marginTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, paddingTop: 10,
  },
  infoText: { color: COLORS.body, fontSize: 13, lineHeight: 19, marginTop: 6 },
});
