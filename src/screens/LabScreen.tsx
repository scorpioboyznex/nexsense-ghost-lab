import React from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  AnomalyResult,
  Baseline,
  EXPLANATIONS,
  SENSOR_LABEL,
  SENSOR_UNIT,
  SensorKey,
} from '../anomaly';
import type { SpikeEvent } from '../storage';
import { COLORS, ui } from '../theme';

export type SensorValues = Partial<Record<SensorKey, number>>;
export type Availability = Partial<Record<SensorKey, boolean>>;

export const ALL_SENSORS: SensorKey[] = [
  'magnetometer',
  'akselerometer',
  'giroskop',
  'barometer',
  'cahaya',
];

function formatValue(key: SensorKey, value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return '—';
  const digits = key === 'cahaya' ? 0 : 2;
  return `${value.toFixed(digits)} ${SENSOR_UNIT[key]}`;
}

interface Props {
  values: SensorValues;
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
}

export default function LabScreen(props: Props): React.JSX.Element {
  const { anomaly, baseline, spikeThreshold } = props;
  const scoreColor =
    anomaly.score >= spikeThreshold ? COLORS.pink : anomaly.score >= 35 ? COLORS.cyan : '#22d3ee';

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <Text style={ui.brand}>SCORPIO BOYZ NEX</Text>
      <Text style={ui.title}>NEXSENSE</Text>
      <Text style={ui.subtitle}>Ghost Hunt Lab — detektor anomali multi-sensor</Text>
      <Text style={ui.honest}>
        Aplikasi ini mengukur perubahan sensor HP terhadap baseline ruangan. Skor tinggi berarti
        lingkungan berubah, bukan bukti keberadaan jin atau hantu.
      </Text>
      <Pressable onPress={props.onOpenAbout} accessibilityRole="button">
        <Text style={ui.link}>Tentang & etika investigasi →</Text>
      </Pressable>

      <View style={[styles.scoreCard, { borderColor: scoreColor }]}>
        <Text style={styles.scoreLabel}>SKOR ANOMALI</Text>
        <Text style={[styles.scoreValue, { color: scoreColor }]}>
          {baseline ? anomaly.score : '—'}
        </Text>
        <Text style={styles.scoreHint}>
          {baseline
            ? anomaly.dominant
              ? `Deviasi terbesar: ${SENSOR_LABEL[anomaly.dominant]}`
              : 'Menunggu data sensor…'
            : 'Kalibrasi baseline dulu (HP diam 30 detik)'}
        </Text>
        {props.calibrating ? (
          <View style={styles.progressTrack}>
            <View
              style={[styles.progressFill, { width: `${Math.round(props.calibProgress * 100)}%` }]}
            />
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
              ? `Mengkalibrasi… ${Math.ceil(props.calibrationSeconds * (1 - props.calibProgress))} dtk`
              : baseline
                ? 'Kalibrasi ulang baseline'
                : 'Kalibrasi baseline 30 detik'}
          </Text>
        </Pressable>
        <Pressable style={ui.buttonSecondary} onPress={props.onToggleSession} accessibilityRole="button">
          <Text style={ui.buttonText}>
            {props.sessionActive ? 'Akhiri & simpan sesi' : 'Mulai sesi investigasi'}
          </Text>
        </Pressable>
      </View>

      {props.notice ? <Text style={ui.notice}>{props.notice}</Text> : null}

      <Text style={ui.sectionTitle}>Sensor langsung</Text>
      {ALL_SENSORS.map((key) => (
        <View key={key} style={styles.sensorRow}>
          <Text style={styles.sensorName}>{SENSOR_LABEL[key]}</Text>
          <Text style={styles.sensorValue}>
            {props.available[key] === false
              ? key === 'cahaya' && Platform.OS !== 'android'
                ? 'tidak tersedia (Android saja)'
                : 'tidak tersedia di HP ini'
              : formatValue(key, props.values[key])}
          </Text>
        </View>
      ))}

      <Text style={ui.sectionTitle}>Jelaskan Ini</Text>
      <View style={ui.card}>
        {baseline && anomaly.dominant ? (
          <>
            <Text style={ui.cardTitle}>
              {SENSOR_LABEL[anomaly.dominant]} menyimpang paling jauh dari baseline. Penyebab biasa
              paling mungkin:
            </Text>
            {EXPLANATIONS[anomaly.dominant].map((line) => (
              <Text key={line} style={ui.bullet}>
                • {line}
              </Text>
            ))}
          </>
        ) : (
          <Text style={ui.bullet}>
            Setelah kalibrasi, panel ini menjelaskan penyebab biasa paling mungkin dari sensor yang
            melonjak — elektronik, gerakan HP, tekanan udara, atau cahaya berubah.
          </Text>
        )}
      </View>

      <Text style={ui.sectionTitle}>Timeline kejadian</Text>
      <View style={ui.card}>
        {props.spikes.length === 0 ? (
          <Text style={ui.bullet}>
            Belum ada lonjakan sensor di atas skor {spikeThreshold} atau kejadian gerakan kamera.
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
        {props.reduceMotion ? ' · gerak dikurangi aktif' : ''}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scoreCard: {
    marginTop: 20,
    borderWidth: 1.5,
    borderRadius: 20,
    padding: 20,
    backgroundColor: COLORS.card,
    alignItems: 'center',
  },
  scoreLabel: { color: COLORS.cyanSoft, letterSpacing: 3, fontSize: 12, fontWeight: '700' },
  scoreValue: { fontSize: 84, fontWeight: '900', lineHeight: 96 },
  scoreHint: { color: COLORS.body, fontSize: 14, textAlign: 'center' },
  progressTrack: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0f2a4a',
    marginTop: 16,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: COLORS.cyan },
  sensorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  sensorName: { color: COLORS.body, fontSize: 15 },
  sensorValue: { color: COLORS.cyan, fontSize: 15, fontWeight: '700' },
});
