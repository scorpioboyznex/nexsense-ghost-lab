import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GRID_H, GRID_W, compareGrids, luminanceGridFromJpegBase64 } from '../motion';
import { COLORS, ui } from '../theme';

// Interval awal deteksi gerakan. Adaptif: bila satu frame (foto + decode
// JPEG) butuh waktu lebih lama dari interval, interval dilonggarkan agar
// HP kelas bawah (POCO M3) tidak menumpuk antrean frame / OOM.
const MOTION_INTERVAL_MS = 1200;
const MOTION_INTERVAL_MAX_MS = 3000;
const MOTION_THRESHOLD = 35;
const MOTION_COOLDOWN_MS = 5000;

interface Props {
  /** Dipanggil saat gerakan signifikan terdeteksi, untuk timeline sesi. */
  onMotionEvent: (score: number) => void;
  /** Tab kamera sedang aktif. Loop gerakan berhenti saat tidak aktif. */
  active?: boolean;
}

export default function CameraScreen({ onMotionEvent, active = true }: Props): React.JSX.Element {
  const [permission, requestPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();
  const [torch, setTorch] = useState(false);
  const [night, setNight] = useState(true);
  const [motionOn, setMotionOn] = useState(false);
  const [motionScore, setMotionScore] = useState<number | null>(null);
  const [brightness, setBrightness] = useState<number | null>(null);
  const [hottest, setHottest] = useState<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [intervalMs, setIntervalMs] = useState(MOTION_INTERVAL_MS);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');

  const cameraRef = useRef<CameraView | null>(null);
  const prevGridRef = useRef<number[] | null>(null);
  const busyRef = useRef(false);
  const lastEventRef = useRef(0);
  const onMotionRef = useRef(onMotionEvent);
  onMotionRef.current = onMotionEvent;

  // Berhenti saat aplikasi masuk background; lanjut saat kembali aktif.
  useEffect(() => {
    const subState = AppState.addEventListener('change', (state) => {
      setAppActive(state === 'active');
    });
    return () => subState.remove();
  }, []);

  // Loop deteksi gerakan: foto berkala kualitas terendah -> grid luminance.
  // Penjadwalan rekursif setTimeout SETELAH frame selesai diproses, bukan
  // setInterval: tidak ada antrean frame, frame dilewati bila proses
  // sebelumnya belum selesai (guard busyRef), interval adaptif terhadap
  // kecepatan decode perangkat.
  useEffect(() => {
    if (!motionOn || !active || !appActive) {
      prevGridRef.current = null;
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let currentInterval = MOTION_INTERVAL_MS;
    setIntervalMs(currentInterval);

    const tick = async (): Promise<void> => {
      if (cancelled) return;
      const startedAt = Date.now();
      // Guard in-flight: lewati frame ini bila proses sebelumnya belum
      // selesai — jangan pernah menumpuk antrean.
      if (!busyRef.current && cameraRef.current) {
        busyRef.current = true;
        try {
          const photo = await cameraRef.current.takePictureAsync({
            quality: 0,
            base64: true,
            skipProcessing: true,
            shutterSound: false,
          });
          if (!cancelled && photo?.base64) {
            const grid = luminanceGridFromJpegBase64(photo.base64);
            if (grid) {
              if (prevGridRef.current) {
                const result = compareGrids(prevGridRef.current, grid);
                setMotionScore(result.score);
                setBrightness(Math.round(result.brightness));
                setHottest(result.score >= MOTION_THRESHOLD ? result.hottestCell : null);
                const now = Date.now();
                if (
                  result.score >= MOTION_THRESHOLD &&
                  now - lastEventRef.current > MOTION_COOLDOWN_MS
                ) {
                  lastEventRef.current = now;
                  onMotionRef.current(result.score);
                }
              }
              prevGridRef.current = grid;
            }
          }
        } catch {
          // Frame gagal diambil (mis. kamera sibuk merekam) — lewati saja.
        } finally {
          busyRef.current = false;
        }
      }
      if (cancelled) return;
      // Adaptasi: frame lambat -> longgarkan interval (maks 3 detik);
      // frame cepat -> rapatkan perlahan kembali ke 1,2 detik.
      const elapsed = Date.now() - startedAt;
      if (elapsed > currentInterval) {
        currentInterval = Math.min(
          MOTION_INTERVAL_MAX_MS,
          Math.ceil((elapsed * 1.25) / 100) * 100,
        );
      } else if (currentInterval > MOTION_INTERVAL_MS) {
        currentInterval = Math.max(MOTION_INTERVAL_MS, currentInterval - 200);
      }
      setIntervalMs(currentInterval);
      timer = setTimeout(() => {
        tick().catch(() => undefined);
      }, currentInterval);
    };
    tick().catch(() => undefined);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      prevGridRef.current = null;
    };
  }, [motionOn, active, appActive]);

  const toggleRecording = useCallback(async (): Promise<void> => {
    if (!cameraRef.current) return;
    if (recording) {
      cameraRef.current.stopRecording();
      return;
    }
    if (!micPermission?.granted) {
      // Rationale izin sebelum dialog sistem: jelaskan kenapa mikrofon diminta.
      const proceed = await new Promise<boolean>((resolve) => {
        Alert.alert(
          'Izin mikrofon untuk video',
          'Video kamera malam direkam dengan suara ruangan, jadi NEXSENSE butuh izin mikrofon. Rekaman tersimpan lokal di HP ini dan mikrofon hanya aktif selama lo merekam.',
          [
            { text: 'Batal', style: 'cancel', onPress: () => resolve(false) },
            { text: 'Lanjut', onPress: () => resolve(true) },
          ],
          { cancelable: false },
        );
      });
      if (!proceed) return;
      const res = await requestMicPermission();
      if (!res.granted) {
        setNotice('Izin mikrofon ditolak — video direkam tanpa suara tetap butuh izin ini di sebagian HP. Coba izinkan dulu.');
        return;
      }
    }
    setRecording(true);
    setNotice('Merekam video… tekan Berhenti untuk selesai. Video tersimpan lokal.');
    try {
      const video = await cameraRef.current.recordAsync({ maxDuration: 300 });
      if (video?.uri) {
        const dir = `${FileSystem.documentDirectory}video/`;
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => undefined);
        const dest = `${dir}nexsense-${Date.now()}.mp4`;
        await FileSystem.copyAsync({ from: video.uri, to: dest });
        setNotice('Video tersimpan lokal di HP ini.');
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(dest, { mimeType: 'video/mp4' });
        }
      }
    } catch {
      setNotice('Rekaman video gagal di perangkat ini.');
    } finally {
      setRecording(false);
    }
  }, [recording, micPermission, requestMicPermission]);

  if (!permission) {
    return (
      <View style={ui.screen}>
        <Text style={[ui.bullet, { padding: 20, paddingTop: 56 }]}>Memeriksa izin kamera…</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
        <Text style={ui.title}>Kamera Malam</Text>
        <Text style={ui.honest}>
          NEXSENSE butuh izin kamera untuk pratinjau malam dan deteksi gerakan antar-frame. Kamera
          hanya aktif saat tab ini dibuka, foto analisis gerakan tidak disimpan, dan tidak ada data
          yang dikirim ke mana pun.
        </Text>
        <Pressable style={ui.button} onPress={requestPermission} accessibilityRole="button">
          <Text style={ui.buttonText}>Izinkan kamera</Text>
        </Pressable>
      </ScrollView>
    );
  }

  const hotX = hottest !== null ? hottest % GRID_W : null;
  const hotY = hottest !== null ? Math.floor(hottest / GRID_W) : null;

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <Text style={ui.title}>Kamera Malam</Text>
      <Text style={ui.honest}>
        Deteksi gerakan membandingkan foto berkala tiap ~{(intervalMs / 1000).toFixed(1).replace('.', ',')} detik (interval adaptif mengikuti kecepatan HP, grid kecerahan kasar). Skor naik
        berarti gambar berubah — orang lewat, cahaya berubah, atau HP bergeser. Bukan deteksi
        makhluk.
      </Text>

      <View style={styles.previewWrap}>
        <CameraView
          ref={cameraRef}
          style={styles.preview}
          facing="back"
          enableTorch={torch}
          mode={recording ? 'video' : 'picture'}
        />
        {night ? <View pointerEvents="none" style={styles.nightOverlay} /> : null}
        {hotX !== null && hotY !== null ? (
          <View
            pointerEvents="none"
            style={[
              styles.hotCell,
              {
                left: `${(hotX / GRID_W) * 100}%`,
                top: `${(hotY / GRID_H) * 100}%`,
                width: `${100 / GRID_W}%`,
                height: `${100 / GRID_H}%`,
              },
            ]}
          />
        ) : null}
        <View pointerEvents="none" style={styles.overlayBar}>
          <Text style={styles.overlayText}>
            Gerakan: {motionOn ? (motionScore ?? '…') : 'mati'}
            {brightness !== null && motionOn ? ` · Kecerahan: ${brightness}/255` : ''}
            {recording ? ' · ● REC' : ''}
          </Text>
        </View>
      </View>

      <Pressable
        style={motionOn ? ui.buttonDanger : ui.button}
        onPress={() => setMotionOn((v) => !v)}
        accessibilityRole="button"
      >
        <Text style={ui.buttonText}>
          {motionOn ? 'Matikan deteksi gerakan' : 'Nyalakan deteksi gerakan'}
        </Text>
      </Pressable>
      <Pressable style={ui.buttonSecondary} onPress={() => setTorch((v) => !v)} accessibilityRole="button">
        <Text style={ui.buttonText}>Senter: {torch ? 'nyala' : 'mati'}</Text>
      </Pressable>
      <Pressable style={ui.buttonSecondary} onPress={() => setNight((v) => !v)} accessibilityRole="button">
        <Text style={ui.buttonText}>Mode malam (tint biru): {night ? 'nyala' : 'mati'}</Text>
      </Pressable>
      <Pressable
        style={recording ? ui.buttonDanger : ui.buttonSecondary}
        onPress={toggleRecording}
        accessibilityRole="button"
      >
        <Text style={ui.buttonText}>{recording ? 'Berhenti merekam' : 'Rekam video'}</Text>
      </Pressable>

      {notice ? <Text style={ui.notice}>{notice}</Text> : null}

      <Text style={ui.sectionTitle}>Kejujuran fitur ini</Text>
      <View style={ui.card}>
        <Text style={ui.bullet}>
          • Mode malam adalah tint biru di atas pratinjau plus senter — HP tidak punya penglihatan
          inframerah, jadi gelap total tetap gelap.
        </Text>
        <Text style={ui.bullet}>
          • Kotak merah menandai area gambar yang paling berubah, bukan posisi makhluk.
        </Text>
        <Text style={ui.bullet}>
          • Video direkam apa adanya tanpa overlay grafik sensor — overlay butuh pemrosesan video
          native yang belum ada di versi ini.
        </Text>
        <Text style={ui.bullet}>
          • Kejadian gerakan signifikan dicatat ke timeline sesi di tab Lab.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  previewWrap: {
    marginTop: 16,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: COLORS.cyan,
    aspectRatio: 3 / 4,
    backgroundColor: '#000',
  },
  preview: { flex: 1 },
  nightOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(2, 60, 140, 0.28)',
  },
  hotCell: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: COLORS.pink,
    backgroundColor: 'rgba(244, 114, 182, 0.18)',
  },
  overlayBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  overlayText: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
});
