import {
  RecordingPresets,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  EvpRecording,
  addRecording,
  loadRecordings,
  removeRecording,
} from '../recordings';
import { COLORS, ui } from '../theme';

const MAX_LEVEL_BARS = 48;

function formatDuration(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/** Metering dBFS (-160..0) -> 0..1 untuk grafik level. */
function meteringToLevel(metering: number | undefined): number {
  if (metering === undefined || !Number.isFinite(metering)) return 0;
  return Math.max(0, Math.min(1, (metering + 60) / 60));
}

export default function EvpScreen(): React.JSX.Element {
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const recorderState = useAudioRecorderState(recorder, 150);
  const player = useAudioPlayer(null);

  const [recordings, setRecordings] = useState<EvpRecording[]>([]);
  const [levels, setLevels] = useState<number[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const peakRef = useRef<number | null>(null);

  useEffect(() => {
    loadRecordings().then(setRecordings).catch(() => undefined);
  }, []);

  // Riwayat level suara dari metering selama merekam.
  useEffect(() => {
    if (!recorderState.isRecording) return;
    const level = meteringToLevel(recorderState.metering);
    if (recorderState.metering !== undefined) {
      peakRef.current =
        peakRef.current === null
          ? recorderState.metering
          : Math.max(peakRef.current, recorderState.metering);
    }
    setLevels((prev) => [...prev, level].slice(-MAX_LEVEL_BARS));
  }, [recorderState.isRecording, recorderState.metering, recorderState.durationMillis]);

  const startRecording = useCallback(async (): Promise<void> => {
    try {
      // Rationale izin sebelum dialog sistem bila izin belum diberikan.
      const existing = await getRecordingPermissionsAsync().catch(() => null);
      if (!existing?.granted) {
        const proceed = await new Promise<boolean>((resolve) => {
          Alert.alert(
            'Izin mikrofon untuk EVP',
            'Perekam EVP butuh izin mikrofon untuk merekam suara ruangan saat lo menekan tombol rekam. Rekaman tersimpan lokal di HP ini, tidak diunggah ke mana pun, dan mikrofon mati di luar sesi rekam.',
            [
              { text: 'Batal', style: 'cancel', onPress: () => resolve(false) },
              { text: 'Lanjut', onPress: () => resolve(true) },
            ],
            { cancelable: false },
          );
        });
        if (!proceed) return;
      }
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setNotice('Izin mikrofon ditolak. NEXSENSE hanya merekam saat lo menekan tombol rekam.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      peakRef.current = null;
      setLevels([]);
      recorder.record();
      setNotice('Merekam… ucapkan pertanyaan, beri jeda sunyi, lalu berhenti dan dengarkan ulang.');
    } catch {
      setNotice('Gagal memulai rekaman di perangkat ini.');
    }
  }, [recorder]);

  const stopRecording = useCallback(async (): Promise<void> => {
    try {
      const duration = recorderState.durationMillis;
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) {
        setNotice('Rekaman selesai tapi file tidak ditemukan.');
        return;
      }
      const dir = `${FileSystem.documentDirectory}evp/`;
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => undefined);
      const dest = `${dir}evp-${Date.now()}.m4a`;
      await FileSystem.copyAsync({ from: uri, to: dest });
      const rec: EvpRecording = {
        id: `${Date.now()}`,
        uri: dest,
        createdAt: new Date().toISOString(),
        durationMillis: duration,
        peakMetering: peakRef.current,
      };
      setRecordings(await addRecording(rec));
      setNotice('Rekaman tersimpan lokal. Dengarkan dengan headphone, catat menit yang menarik.');
    } catch {
      setNotice('Gagal menyimpan rekaman.');
    }
  }, [recorder, recorderState.durationMillis]);

  const togglePlay = useCallback(
    async (rec: EvpRecording): Promise<void> => {
      try {
        if (playingId === rec.id) {
          player.pause();
          setPlayingId(null);
          return;
        }
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        player.replace({ uri: rec.uri });
        player.play();
        setPlayingId(rec.id);
      } catch {
        setNotice('Gagal memutar rekaman ini.');
      }
    },
    [player, playingId],
  );

  const deleteRecording = useCallback(async (rec: EvpRecording): Promise<void> => {
    await FileSystem.deleteAsync(rec.uri, { idempotent: true }).catch(() => undefined);
    setRecordings(await removeRecording(rec.id));
    if (playingId === rec.id) setPlayingId(null);
  }, [playingId]);

  const shareRecording = useCallback(async (rec: EvpRecording): Promise<void> => {
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(rec.uri, { mimeType: 'audio/mp4' });
    } else {
      setNotice('Berbagi file tidak tersedia di perangkat ini.');
    }
  }, []);

  const currentLevel = meteringToLevel(recorderState.metering);

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <Text style={ui.title}>Perekam EVP</Text>
      <Text style={ui.honest}>
        Rekam sesi tanya-jawab di ruangan sunyi, lalu dengarkan ulang. Aplikasi ini tidak
        mentranskripsi suara dengan AI — model transkripsi terbukti berhalusinasi kata pada audio
        sunyi, jadi telinga lo yang menilai, bukan mesin.
      </Text>

      <View style={[ui.card, { marginTop: 16 }]}>
        <Text style={ui.cardTitle}>
          {recorderState.isRecording
            ? `● Merekam ${formatDuration(recorderState.durationMillis)}`
            : 'Siap merekam'}
        </Text>
        <Text style={ui.bullet}>
          Grafik level suara (dari metering mikrofon, bukan spektrogram frekuensi):
        </Text>
        <View style={styles.levelChart}>
          {(levels.length > 0 ? levels : [0]).map((level, i) => (
            <View
              key={i}
              style={[
                styles.levelBar,
                {
                  height: `${Math.max(4, level * 100)}%`,
                  backgroundColor: level > 0.75 ? COLORS.pink : COLORS.cyan,
                },
              ]}
            />
          ))}
        </View>
        <Text style={ui.bullet}>
          Level saat ini: {recorderState.isRecording ? `${Math.round(currentLevel * 100)}%` : '—'}
          {recorderState.metering !== undefined && recorderState.isRecording
            ? ` (${recorderState.metering.toFixed(1)} dBFS)`
            : ''}
        </Text>
        {recorderState.isRecording ? (
          <Pressable style={ui.buttonDanger} onPress={stopRecording} accessibilityRole="button">
            <Text style={ui.buttonText}>Berhenti & simpan rekaman</Text>
          </Pressable>
        ) : (
          <Pressable style={ui.button} onPress={startRecording} accessibilityRole="button">
            <Text style={ui.buttonText}>Mulai rekam EVP</Text>
          </Pressable>
        )}
      </View>

      {notice ? <Text style={ui.notice}>{notice}</Text> : null}

      <Text style={ui.sectionTitle}>Rekaman lokal</Text>
      <View style={ui.card}>
        {recordings.length === 0 ? (
          <Text style={ui.bullet}>Belum ada rekaman. Semua rekaman hanya tersimpan di HP ini.</Text>
        ) : (
          recordings.map((rec) => (
            <View key={rec.id} style={styles.recRow}>
              <Text style={ui.bullet}>
                {new Date(rec.createdAt).toLocaleString('id-ID')} · {formatDuration(rec.durationMillis)}
                {rec.peakMetering !== null ? ` · puncak ${rec.peakMetering.toFixed(1)} dBFS` : ''}
              </Text>
              <View style={styles.recActions}>
                <Pressable onPress={() => togglePlay(rec)} accessibilityRole="button">
                  <Text style={ui.link}>{playingId === rec.id ? 'Jeda' : 'Putar'}</Text>
                </Pressable>
                <Pressable onPress={() => shareRecording(rec)} accessibilityRole="button">
                  <Text style={ui.link}>Bagikan</Text>
                </Pressable>
                <Pressable onPress={() => deleteRecording(rec)} accessibilityRole="button">
                  <Text style={[ui.link, { color: COLORS.pink }]}>Hapus</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </View>

      <Text style={ui.sectionTitle}>Cara menilai rekaman dengan jujur</Text>
      <View style={ui.card}>
        <Text style={ui.bullet}>• Catat sumber suara biasa: perut, napas, AC, kendaraan jauh, pipa air.</Text>
        <Text style={ui.bullet}>
          • Dengarkan tanpa diberi tahu “kata apa yang harus terdengar” — sugesti membuat otak
          memaksakan kata pada noise (pareidolia audio).
        </Text>
        <Text style={ui.bullet}>
          • Suara yang hanya terdengar setelah di-loop dan diperlambat berkali-kali hampir pasti
          pola acak, bukan pesan.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  levelChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 72,
    gap: 2,
    marginTop: 10,
    marginBottom: 6,
  },
  levelBar: { flex: 1, borderRadius: 2, minHeight: 3 },
  recRow: { marginTop: 10 },
  recActions: { flexDirection: 'row', gap: 22 },
});
