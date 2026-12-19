import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { MotionCluster, compareGrids, luminanceGridFromJpegBase64, motionCluster } from '../motion';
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
  const [filter, setFilter] = useState<'normal' | 'night' | 'red' | 'thermal'>('night');
  const [cluster, setCluster] = useState<MotionCluster | null>(null);
  const [evidence, setEvidence] = useState<string[]>([]);
  const [motionOn, setMotionOn] = useState(false);
  const [motionScore, setMotionScore] = useState<number | null>(null);
  const [brightness, setBrightness] = useState<number | null>(null);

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
                setCluster(
                  result.score >= 12 ? motionCluster(prevGridRef.current, grid) : null,
                );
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

  const takeEvidencePhoto = useCallback(async (): Promise<void> => {
    if (!cameraRef.current || busyRef.current) return;
    busyRef.current = true;
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8, shutterSound: false });
      if (photo?.uri) {
        const dir = `${FileSystem.documentDirectory}bukti/`;
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => undefined);
        const stamp = new Date().toISOString().replace(/[:.]/g, '-');
        const dest = `${dir}bukti-${stamp}.jpg`;
        await FileSystem.copyAsync({ from: photo.uri, to: dest });
        setEvidence((prev) => [dest, ...prev].slice(0, 20));
        setNotice(`Foto bukti tersimpan ${new Date().toLocaleString('id-ID')} (cap waktu di nama file).`);
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(dest, { mimeType: 'image/jpeg' });
        }
      }
    } catch {
      setNotice('Foto bukti gagal diambil di perangkat ini.');
    } finally {
      busyRef.current = false;
    }
  }, []);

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

  const FILTERS: { key: typeof filter; label: string; tint: string | null; note: string }[] = [
    { key: 'normal', label: 'Normal', tint: null, note: 'Pratinjau apa adanya.' },
    { key: 'night', label: 'Night Vision', tint: 'rgba(20, 220, 90, 0.30)', note: 'Filter hijau gaya night vision — filter visual, bukan inframerah asli.' },
    { key: 'red', label: 'Red Light', tint: 'rgba(220, 30, 30, 0.32)', note: 'Cahaya merah menjaga adaptasi mata gelap, seperti senter merah investigator.' },
    { key: 'thermal', label: 'Thermal-style', tint: 'rgba(255, 110, 0, 0.30)', note: 'Filter visual oranye — BUKAN thermal asli, HP tidak punya sensor panas.' },
  ];
  const activeFilter = FILTERS.find((f) => f.key === filter) ?? FILTERS[1]!;

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <Text style={ui.title}>Kamera Ghost Detector</Text>
      <Text style={ui.honest}>
        Mode SLS: figur garis digambar di area gambar yang paling berubah antar-frame, seperti
        kamera SLS di acara ghost hunting. Jujur saja: figur itu visualisasi deteksi gerakan —
        orang lewat, cahaya berubah, atau HP bergeser semuanya menggambar figur. Bukan bukti hantu.
      </Text>

      <View style={styles.previewWrap}>
        <CameraView
          ref={cameraRef}
          style={styles.preview}
          facing="back"
          enableTorch={torch}
          mode={recording ? 'video' : 'picture'}
        />
        {activeFilter.tint ? (
          <View pointerEvents="none" style={[styles.tintOverlay, { backgroundColor: activeFilter.tint }]} />
        ) : null}
        {cluster && motionOn ? (
          <View
            pointerEvents="none"
            style={[
              styles.clusterBox,
              {
                left: `${cluster.x * 100}%`,
                top: `${cluster.y * 100}%`,
                width: `${Math.max(cluster.w, 0.18) * 100}%`,
                height: `${Math.max(cluster.h, 0.3) * 100}%`,
              },
            ]}
          >
            <Svg width="100%" height="100%" viewBox="0 0 100 160" preserveAspectRatio="none">
              {/* Figur garis SLS: kepala, badan, lengan, kaki */}
              <Circle cx={50} cy={18} r={13} stroke="#4ade80" strokeWidth={4} fill="none" />
              <Line x1={50} y1={31} x2={50} y2={88} stroke="#4ade80" strokeWidth={4} />
              <Line x1={50} y1={48} x2={16} y2={78} stroke="#4ade80" strokeWidth={4} />
              <Line x1={50} y1={48} x2={84} y2={78} stroke="#4ade80" strokeWidth={4} />
              <Line x1={50} y1={88} x2={24} y2={148} stroke="#4ade80" strokeWidth={4} />
              <Line x1={50} y1={88} x2={76} y2={148} stroke="#4ade80" strokeWidth={4} />
            </Svg>
            <Text style={styles.clusterLabel}>
              GERAKAN {motionScore ?? '…'} · {cluster.cells} sel
            </Text>
          </View>
        ) : null}
        <View pointerEvents="none" style={styles.overlayBar}>
          <Text style={styles.overlayText}>
            {activeFilter.label} · Gerakan: {motionOn ? (motionScore ?? '…') : 'mati'}
            {brightness !== null && motionOn ? ` · Terang: ${brightness}/255` : ''}
            {recording ? ' · ● REC' : ''}
          </Text>
          <Text style={styles.overlaySmall}>
            Figur dari deteksi gerakan antar-frame, bukan bukti hantu.
          </Text>
        </View>
      </View>

      <View style={styles.chipRow}>
        {FILTERS.map((f) => (
          <Pressable
            key={f.key}
            style={[styles.chip, filter === f.key && styles.chipActive]}
            onPress={() => setFilter(f.key)}
            accessibilityRole="button"
          >
            <Text style={[styles.chipText, filter === f.key && styles.chipTextActive]}>{f.label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={ui.honest}>{activeFilter.note}</Text>

      <Pressable
        style={motionOn ? ui.buttonDanger : ui.button}
        onPress={() => setMotionOn((v) => !v)}
        accessibilityRole="button"
      >
        <Text style={ui.buttonText}>
          {motionOn ? 'Matikan SLS deteksi gerakan' : 'Nyalakan SLS deteksi gerakan'}
        </Text>
      </Pressable>
      <Pressable style={ui.buttonSecondary} onPress={() => setTorch((v) => !v)} accessibilityRole="button">
        <Text style={ui.buttonText}>Senter: {torch ? 'nyala' : 'mati'}</Text>
      </Pressable>
      <Pressable style={ui.buttonSecondary} onPress={takeEvidencePhoto} accessibilityRole="button">
        <Text style={ui.buttonText}>Foto bukti (cap waktu)</Text>
      </Pressable>
      <Pressable
        style={recording ? ui.buttonDanger : ui.buttonSecondary}
        onPress={toggleRecording}
        accessibilityRole="button"
      >
        <Text style={ui.buttonText}>{recording ? 'Berhenti merekam' : 'Rekam video'}</Text>
      </Pressable>

      {notice ? <Text style={ui.notice}>{notice}</Text> : null}
      {evidence.length > 0 ? (
        <Text style={ui.honest}>{evidence.length} foto bukti tersimpan lokal sesi ini.</Text>
      ) : null}

      <Text style={ui.sectionTitle}>Cara membaca layar ini</Text>
      <View style={ui.card}>
        <Text style={ui.bullet}>
          • Skor gerakan 0–100 dari selisih kecerahan antar foto berkala (~{(intervalMs / 1000).toFixed(1).replace('.', ',')} detik,
          adaptif). Di bawah 12 dianggap tenang, 35+ dicatat ke timeline sesi.
        </Text>
        <Text style={ui.bullet}>
          • Kotak + figur menandai area gambar yang paling berubah. Letakkan HP diam di tripod/meja
          agar figur hanya muncul dari gerakan di ruangan, bukan HP bergeser.
        </Text>
        <Text style={ui.bullet}>
          • Filter Night Vision / Red Light / Thermal-style adalah tint visual. Gelap total tetap
          gelap tanpa senter — HP tidak punya inframerah/thermal.
        </Text>
        <Text style={ui.bullet}>
          • Video direkam apa adanya tanpa overlay figur — overlay butuh pemrosesan video native.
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
  tintOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  clusterBox: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#4ade80',
    backgroundColor: 'rgba(74, 222, 128, 0.08)',
  },
  clusterLabel: {
    position: 'absolute', top: -22, left: 0, color: '#4ade80',
    fontSize: 11, fontWeight: '900', letterSpacing: 1,
  },
  overlayBar: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.72)', paddingVertical: 8, paddingHorizontal: 12,
  },
  overlayText: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  overlaySmall: { color: COLORS.muted, fontSize: 11, marginTop: 2 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 999,
    paddingVertical: 8, paddingHorizontal: 14,
  },
  chipActive: { backgroundColor: '#0284c7', borderColor: COLORS.cyan },
  chipText: { color: COLORS.muted, fontWeight: '700', fontSize: 13 },
  chipTextActive: { color: '#f0f9ff' },
});
