import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AnomalyResult, SENSOR_LABEL, SensorKey } from '../anomaly';
import { COLORS, ui } from '../theme';
import { WORD_BANK, pickSimulatedWord } from '../words';
import type { SensorValues } from './LabScreen';

interface Props {
  values: SensorValues;
  anomaly: AnomalyResult;
  hasBaseline: boolean;
}

interface WordEvent {
  word: string;
  trigger: string;
  at: string;
}

/**
 * Spirit Box NEXSENSE: sweep noise radio lokal + kata bank Indonesia yang
 * diucapkan saat sensor berubah. Hiburan berlabel jelas — pemicu tiap kata
 * (sensor apa yang berubah, skor berapa) selalu ditampilkan, jadi tidak ada
 * kesan kata datang dari entitas.
 */
export default function SpiritBoxScreen({ values, anomaly, hasBaseline }: Props): React.JSX.Element {
  const [on, setOn] = useState(false);
  const [speak, setSpeak] = useState(true);
  const [current, setCurrent] = useState<WordEvent | null>(null);
  const [history, setHistory] = useState<WordEvent[]>([]);
  const saltRef = useRef(0);
  const lastTriggerRef = useRef(0);
  const sweepPlayer = useAudioPlayer(require('../../assets/sweep.wav'));

  const emitWord = useCallback(
    (trigger: string, sensorValue: number): void => {
      saltRef.current += 1;
      const word = pickSimulatedWord(sensorValue, saltRef.current);
      const event: WordEvent = { word, trigger, at: new Date().toLocaleTimeString('id-ID') };
      setCurrent(event);
      setHistory((prev) => [event, ...prev].slice(0, 15));
      if (speak) {
        Speech.stop();
        Speech.speak(word, { language: 'id-ID', rate: 0.92, pitch: 0.85 });
      }
    },
    [speak],
  );

  // Sweep noise selama mode aktif.
  useEffect(() => {
    if (!on) {
      sweepPlayer.pause();
      Speech.stop();
      return;
    }
    setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
    sweepPlayer.loop = true;
    sweepPlayer.volume = 0.5;
    sweepPlayer.play();
    return () => {
      sweepPlayer.pause();
    };
  }, [on, sweepPlayer]);

  // Pemicu otomatis: skor anomali melewati 45 dengan cooldown 8 detik.
  useEffect(() => {
    if (!on || !hasBaseline) return;
    const now = Date.now();
    if (anomaly.score >= 45 && now - lastTriggerRef.current > 8000) {
      lastTriggerRef.current = now;
      const dom: SensorKey | null = anomaly.dominant;
      const trigger = dom
        ? `${SENSOR_LABEL[dom]} berubah (skor anomali ${anomaly.score})`
        : `Skor anomali ${anomaly.score}`;
      emitWord(trigger, values[dom ?? 'magnetometer'] ?? anomaly.score);
    }
  }, [on, hasBaseline, anomaly, values, emitWord]);

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <Text style={ui.title}>Spirit Box</Text>
      <Text style={[ui.warnLabel, { marginTop: 12 }]}>
        Simulasi hiburan — kata dipilih dari bank {WORD_BANK.length} kata berdasarkan perubahan
        sensor, bukan komunikasi roh.
      </Text>
      <Text style={ui.honest}>
        Seperti spirit box di acara ghost hunting: bunyi sweep radio berjalan, dan saat sensor
        berubah, satu kata dari bank kata Indonesia diucapkan. Bedanya di sini pemicunya
        ditampilkan terang-terangan — lo bisa lihat persis sensor apa yang berubah. Jangan
        mengambil keputusan hidup dari kata simulasi.
      </Text>

      <View style={[ui.card, { marginTop: 16, alignItems: 'center' }]}>
        {current ? (
          <>
            <Text style={styles.word}>“{current.word}”</Text>
            <Text style={styles.trigger}>
              Pemicu: {current.trigger} · {current.at}
            </Text>
          </>
        ) : (
          <Text style={ui.bullet}>
            {on
              ? hasBaseline
                ? 'Sweep berjalan… kata muncul saat skor anomali melewati 45.'
                : 'Sweep berjalan. Kalibrasi baseline di tab Lab agar kata terpicu otomatis, atau ambil kata manual.'
              : 'Nyalakan spirit box untuk mulai sweep.'}
          </Text>
        )}
        <Pressable
          style={on ? ui.buttonDanger : ui.button}
          onPress={() => setOn((v) => !v)}
          accessibilityRole="button"
        >
          <Text style={ui.buttonText}>{on ? 'Matikan spirit box' : 'Nyalakan spirit box'}</Text>
        </Pressable>
        <Pressable
          style={ui.buttonSecondary}
          onPress={() =>
            emitWord('Manual — lo menekan tombol', values.magnetometer ?? values.akselerometer ?? 0)
          }
          accessibilityRole="button"
        >
          <Text style={ui.buttonText}>Ambil kata manual</Text>
        </Pressable>
        <Pressable style={ui.buttonSecondary} onPress={() => setSpeak((v) => !v)} accessibilityRole="button">
          <Text style={ui.buttonText}>Suara kata: {speak ? 'diucapkan' : 'teks saja'}</Text>
        </Pressable>
      </View>

      {history.length > 0 ? (
        <>
          <Text style={ui.sectionTitle}>Riwayat kata + pemicunya</Text>
          <View style={ui.card}>
            {history.map((h, i) => (
              <Text key={`${h.at}-${i}`} style={ui.bullet}>
                {h.at} — “{h.word}” · {h.trigger}
              </Text>
            ))}
          </View>
        </>
      ) : null}

      <Text style={ui.sectionTitle}>Kenapa ini bukan komunikasi</Text>
      <View style={ui.card}>
        <Text style={ui.bullet}>
          • Kata dipilih rumus matematika dari angka sensor. Angka yang sama selalu menghasilkan
          kata yang sama.
        </Text>
        <Text style={ui.bullet}>
          • Otak manusia memaksakan pola bermakna pada bunyi acak (pareidolia) — itu sebabnya sweep
          radio terasa seperti “ada yang bicara”.
        </Text>
        <Text style={ui.bullet}>
          • Aplikasi spirit box komersial bekerja dengan cara yang sama, hanya pemicunya tidak
          ditampilkan. Di sini ditampilkan.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  word: { color: COLORS.text, fontSize: 44, fontWeight: '900', textAlign: 'center', marginVertical: 10 },
  trigger: { color: COLORS.amber, fontSize: 13, textAlign: 'center', lineHeight: 18 },
});
