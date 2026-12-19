import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, AppState, Dimensions, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Line } from 'react-native-svg';
import { MotionCluster, compareGrids, luminanceGridFromJpegBase64, motionCluster } from '../motion';
import { COLORS, glow, ui } from '../theme';

// Interval awal deteksi gerakan. Adaptif: bila satu frame (foto + decode
// JPEG) butuh waktu lebih lama dari interval, interval dilonggarkan agar
// HP kelas bawah (POCO M3) tidak menumpuk antrean frame / OOM.
const MOTION_INTERVAL_MS = 1200;
const MOTION_INTERVAL_MAX_MS = 3000;
const MOTION_THRESHOLD = 35;
const MOTION_COOLDOWN_MS = 5000;

interface Props {
  onMotionEvent: (score: number) => void;
  active?: boolean;
  /** Skor anomali live dari Lab, tampil di HUD Ghost Cam. */
  anomalyScore?: number | null;
  /** Medan magnet live µT untuk HUD. */
  emfUt?: number | null;
  reduceMotion?: boolean;
}

export default function CameraScreen({ onMotionEvent, active = true, anomalyScore = null, emfUt = null, reduceMotion = false }: Props): React.JSX.Element {
  const [permission, requestPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();
  const [torch, setTorch] = useState(false);
  const [filter, setFilter] = useState<'normal' | 'night' | 'red' | 'thermal'>('night');
  const [cluster, setCluster] = useState<MotionCluster | null>(null);
  const [evidence, setEvidence] = useState<string[]>([]);
  const [motionOn, setMotionOn] = useState(true);
  const [motionScore, setMotionScore] = useState<number | null>(null);
  const [brightness, setBrightness] = useState<number | null>(null);

  const [recording, setRecording] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [intervalMs, setIntervalMs] = useState(MOTION_INTERVAL_MS);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [clock, setClock] = useState('');
  const scanAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  // Jam HUD live.
  useEffect(() => {
    const tickClock = (): void => setClock(new Date().toLocaleTimeString('id-ID'));
    tickClock();
    const id = setInterval(tickClock, 1000);
    return () => clearInterval(id);
  }, []);

  // Scanline bergerak + figur idle bernapas. Mati total saat reduced-motion.
  useEffect(() => {
    if (reduceMotion) return;
    const scan = Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(scanAnim, { toValue: 0, duration: 2600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    scan.start(); pulse.start();
    return () => { scan.stop(); pulse.stop(); };
  }, [reduceMotion, scanAnim, pulseAnim]);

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
        <Text style={ui.title}>Ghost Cam</Text>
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

  const detected = Boolean(cluster && motionOn && (motionScore ?? 0) >= 12);
  const figLeft = detected && cluster ? cluster.x : 0.36;
  const figTop = detected && cluster ? cluster.y : 0.3;
  const figW = detected && cluster ? Math.max(cluster.w, 0.24) : 0.28;
  const figH = detected && cluster ? Math.max(cluster.h, 0.36) : 0.42;
  const figColor = detected ? COLORS.green : COLORS.neon;
  const viewH = Math.round(Dimensions.get('window').height * 0.66);
  const scanY = scanAnim.interpolate({ inputRange: [0, 1], outputRange: [0, viewH - 4] });
  const pulseOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.85] });
  const pulseScale = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1.04] });

  return (
    <ScrollView style={ui.screen} contentContainerStyle={styles.content}>
      <Text style={ui.brand}>SCORPIO BOYZ NEX · SLS GHOST DETECTOR</Text>
      <Text style={styles.camTitle}>GHOST CAM</Text>

      {/* ===== VIEWFINDER FULL-BLEED + HUD PERMANEN ===== */}
      <View style={[styles.viewfinder, { height: viewH }]}>
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          mode={recording ? 'video' : 'picture'}
        />
        {activeFilter.tint ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: activeFilter.tint }]} />
        ) : null}
        {/* Vignette 3D: tepi gelap, tengah terang */}
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(1,4,15,0.55)', 'transparent', 'transparent', 'rgba(1,4,15,0.7)']}
          locations={[0, 0.25, 0.7, 1]}
          style={StyleSheet.absoluteFill}
        />

        {/* Grid perspektif lantai 3D */}
        <Svg pointerEvents="none" style={styles.floorGrid} width="100%" height="34%" viewBox="0 0 100 34" preserveAspectRatio="none">
          {[0, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100].map((x) => (
            <Line key={x} x1={50} y1={0} x2={x} y2={34} stroke={COLORS.neon} strokeWidth={0.35} opacity={0.5} />
          ))}
          {[6, 13, 21, 30].map((y) => (
            <Line key={y} x1={0} y1={y} x2={100} y2={y} stroke={COLORS.neon} strokeWidth={0.35} opacity={0.45} />
          ))}
        </Svg>

        {/* Scanline bergerak */}
        {!reduceMotion ? (
          <Animated.View pointerEvents="none" style={[styles.scanline, { transform: [{ translateY: scanY }] }]} />
        ) : null}

        {/* Reticle tengah */}
        <View pointerEvents="none" style={styles.reticle}>
          <Svg width={92} height={92} viewBox="0 0 92 92">
            <Circle cx={46} cy={46} r={30} stroke={COLORS.neon} strokeWidth={1.6} fill="none" opacity={0.85} />
            <Circle cx={46} cy={46} r={3} fill={COLORS.pink} />
            <Line x1={46} y1={2} x2={46} y2={24} stroke={COLORS.neon} strokeWidth={2} />
            <Line x1={46} y1={68} x2={46} y2={90} stroke={COLORS.neon} strokeWidth={2} />
            <Line x1={2} y1={46} x2={24} y2={46} stroke={COLORS.neon} strokeWidth={2} />
            <Line x1={68} y1={46} x2={90} y2={46} stroke={COLORS.neon} strokeWidth={2} />
          </Svg>
        </View>

        {/* Corner brackets HUD */}
        <View pointerEvents="none" style={[styles.corner, styles.cornerTL]} />
        <View pointerEvents="none" style={[styles.corner, styles.cornerTR]} />
        <View pointerEvents="none" style={[styles.corner, styles.cornerBL]} />
        <View pointerEvents="none" style={[styles.corner, styles.cornerBR]} />

        {/* ===== FIGUR SLS PERSISTEN =====
            Idle: siluet neon redup bernapas di area scan, label MEMINDAI.
            Gerakan terdeteksi: figur pindah ke cluster, glow menguat. */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.figure,
            {
              left: `${figLeft * 100}%`,
              top: `${figTop * 100}%`,
              width: `${figW * 100}%`,
              height: `${figH * 100}%`,
              opacity: detected ? 1 : reduceMotion ? 0.55 : pulseOpacity,
              transform: [{ scale: detected || reduceMotion ? 1 : pulseScale }],
              borderColor: figColor,
              backgroundColor: detected ? 'rgba(0,255,157,0.10)' : 'rgba(0,229,255,0.05)',
              ...glow(figColor, detected ? 26 : 14, detected ? 0.95 : 0.5),
            },
          ]}
        >
          <Svg width="100%" height="100%" viewBox="0 0 100 160" preserveAspectRatio="none">
            <Circle cx={50} cy={18} r={13} stroke={figColor} strokeWidth={4.5} fill="none" />
            <Line x1={50} y1={31} x2={50} y2={88} stroke={figColor} strokeWidth={4.5} />
            <Line x1={50} y1={48} x2={14} y2={80} stroke={figColor} strokeWidth={4.5} />
            <Line x1={50} y1={48} x2={86} y2={80} stroke={figColor} strokeWidth={4.5} />
            <Line x1={50} y1={88} x2={22} y2={150} stroke={figColor} strokeWidth={4.5} />
            <Line x1={50} y1={88} x2={78} y2={150} stroke={figColor} strokeWidth={4.5} />
            <Circle cx={50} cy={48} r={4} fill={figColor} />
            <Circle cx={50} cy={88} r={4} fill={figColor} />
          </Svg>
          <Text style={[styles.figureLabel, { color: figColor }]}>
            {detected ? `GERAKAN ${motionScore ?? '…'} · ${cluster?.cells ?? 0} sel` : 'MEMINDAI…'}
          </Text>
        </Animated.View>

        {/* HUD atas: LIVE + jam + filter */}
        <View pointerEvents="none" style={styles.hudTop}>
          <View style={styles.livePill}>
            <View style={[styles.liveDot, recording && { backgroundColor: COLORS.red }]} />
            <Text style={styles.liveText}>{recording ? '● REC' : 'LIVE'}</Text>
          </View>
          <Text style={styles.hudClock}>{clock}</Text>
          <Text style={styles.hudFilter}>{activeFilter.label.toUpperCase()}</Text>
        </View>

        {/* HUD bawah: skor anomali + EMF + gerakan live */}
        <View pointerEvents="none" style={styles.hudBottom}>
          <View style={styles.hudStat}>
            <Text style={styles.hudStatLabel}>SKOR ANOMALI</Text>
            <Text style={[styles.hudStatValue, { color: (anomalyScore ?? 0) >= 60 ? COLORS.pink : COLORS.neon }]}>
              {anomalyScore ?? '—'}
            </Text>
          </View>
          <View style={styles.hudStat}>
            <Text style={styles.hudStatLabel}>EMF</Text>
            <Text style={styles.hudStatValue}>{emfUt !== null ? `${emfUt.toFixed(1)} µT` : '—'}</Text>
          </View>
          <View style={styles.hudStat}>
            <Text style={styles.hudStatLabel}>GERAKAN</Text>
            <Text style={[styles.hudStatValue, { color: detected ? COLORS.green : COLORS.cyanSoft }]}>
              {motionOn ? (motionScore ?? '…') : 'MATI'}
            </Text>
          </View>
          <View style={styles.hudStat}>
            <Text style={styles.hudStatLabel}>TERANG</Text>
            <Text style={styles.hudStatValue}>{brightness !== null && motionOn ? `${brightness}` : '—'}</Text>
          </View>
        </View>
        <Text pointerEvents="none" style={styles.honestHud}>
          Figur = visualisasi deteksi gerakan antar-frame, bukan bukti hantu.
        </Text>
      </View>

      {/* ===== KONTROL ===== */}
      <View style={styles.controls}>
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
          <Text style={ui.buttonText}>{motionOn ? 'Matikan SLS deteksi gerakan' : 'Nyalakan SLS deteksi gerakan'}</Text>
        </Pressable>
        <View style={styles.controlRow}>
          <Pressable style={[ui.buttonSecondary, styles.controlHalf]} onPress={() => setTorch((v) => !v)} accessibilityRole="button">
            <Text style={ui.buttonText}>Senter: {torch ? 'nyala' : 'mati'}</Text>
          </Pressable>
          <Pressable style={[ui.buttonSecondary, styles.controlHalf]} onPress={takeEvidencePhoto} accessibilityRole="button">
            <Text style={ui.buttonText}>Foto bukti</Text>
          </Pressable>
        </View>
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

        <Text style={ui.sectionTitle}>Cara membaca Ghost Cam</Text>
        <View style={ui.card}>
          <Text style={ui.bullet}>
            • Figur neon selalu tampil: redup berlabel MEMINDAI saat ruangan tenang, berpindah dan
            menyala hijau di area yang berubah saat gerakan terdeteksi.
          </Text>
          <Text style={ui.bullet}>
            • Skor gerakan 0–100 dari selisih kecerahan antar foto berkala (~{(intervalMs / 1000).toFixed(1).replace('.', ',')} detik,
            adaptif). Di bawah 12 tenang, 35+ dicatat ke timeline sesi.
          </Text>
          <Text style={ui.bullet}>
            • HUD menampilkan skor anomali sensor, EMF µT, gerakan, dan kecerahan secara live.
            Skor anomali butuh kalibrasi baseline di tab Lab.
          </Text>
          <Text style={ui.bullet}>
            • Letakkan HP diam di tripod/meja agar figur hanya bereaksi pada gerakan ruangan,
            bukan HP bergeser. Orang lewat dan cahaya berubah juga menggambar figur.
          </Text>
          <Text style={ui.bullet}>
            • Filter Night Vision / Red Light / Thermal-style adalah tint visual. Gelap total
            tetap gelap tanpa senter — HP tidak punya inframerah/thermal.
          </Text>
          <Text style={ui.bullet}>
            • Video direkam apa adanya tanpa overlay HUD/figur — overlay butuh pemrosesan video native.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 36 },
  camTitle: {
    color: COLORS.text, fontSize: 44, fontWeight: '900', letterSpacing: 3,
    paddingHorizontal: 18, paddingTop: 42,
    textShadowColor: COLORS.neon, textShadowRadius: 24, textShadowOffset: { width: 0, height: 0 },
  },
  viewfinder: {
    marginTop: 12, width: '100%', backgroundColor: '#000', overflow: 'hidden',
    borderTopWidth: 2, borderBottomWidth: 2, borderColor: COLORS.neon,
    ...glow(COLORS.neon, 28, 0.7),
  },
  floorGrid: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  scanline: {
    position: 'absolute', left: 0, right: 0, top: 0, height: 3,
    backgroundColor: 'rgba(0,229,255,0.85)',
    shadowColor: COLORS.neon, shadowOpacity: 1, shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 }, elevation: 8,
  },
  reticle: {
    position: 'absolute', left: '50%', top: '42%',
    marginLeft: -46, marginTop: -46, opacity: 0.9,
  },
  corner: { position: 'absolute', width: 38, height: 38, borderColor: COLORS.neon },
  cornerTL: { top: 12, left: 12, borderTopWidth: 3.5, borderLeftWidth: 3.5 },
  cornerTR: { top: 12, right: 12, borderTopWidth: 3.5, borderRightWidth: 3.5 },
  cornerBL: { bottom: 64, left: 12, borderBottomWidth: 3.5, borderLeftWidth: 3.5 },
  cornerBR: { bottom: 64, right: 12, borderBottomWidth: 3.5, borderRightWidth: 3.5 },
  figure: { position: 'absolute', borderWidth: 2, borderRadius: 6 },
  figureLabel: {
    position: 'absolute', top: -24, left: 0, fontSize: 12, fontWeight: '900', letterSpacing: 1.5,
    textShadowColor: '#000', textShadowRadius: 6, textShadowOffset: { width: 0, height: 0 },
  },
  hudTop: {
    position: 'absolute', top: 14, left: 58, right: 58,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  livePill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(1,10,30,0.72)', borderWidth: 1.5, borderColor: COLORS.pink,
    borderRadius: 999, paddingVertical: 4, paddingHorizontal: 12,
    ...glow(COLORS.pink, 12, 0.8),
  },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: COLORS.pink },
  liveText: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 2 },
  hudClock: {
    color: COLORS.text, fontSize: 16, fontWeight: '900', letterSpacing: 1.5,
    textShadowColor: COLORS.neon, textShadowRadius: 10, textShadowOffset: { width: 0, height: 0 },
  },
  hudFilter: { color: COLORS.neon, fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  hudBottom: {
    position: 'absolute', left: 0, right: 0, bottom: 22,
    flexDirection: 'row', justifyContent: 'space-around',
    backgroundColor: 'rgba(1,10,30,0.66)', paddingVertical: 8,
    borderTopWidth: 1.5, borderTopColor: 'rgba(0,229,255,0.6)',
  },
  hudStat: { alignItems: 'center' },
  hudStatLabel: { color: COLORS.cyanSoft, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  hudStatValue: {
    color: COLORS.text, fontSize: 21, fontWeight: '900',
    textShadowColor: COLORS.neon, textShadowRadius: 12, textShadowOffset: { width: 0, height: 0 },
  },
  honestHud: {
    position: 'absolute', left: 0, right: 0, bottom: 4, textAlign: 'center',
    color: 'rgba(199,220,245,0.85)', fontSize: 10.5,
  },
  controls: { paddingHorizontal: 18 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  chip: {
    borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 999,
    paddingVertical: 9, paddingHorizontal: 15, backgroundColor: 'rgba(6,24,56,0.8)',
  },
  chipActive: { backgroundColor: '#0369c9', borderColor: COLORS.neon, ...glow(COLORS.neon, 14, 0.8) },
  chipText: { color: COLORS.muted, fontWeight: '800', fontSize: 13 },
  chipTextActive: { color: '#fff' },
  controlRow: { flexDirection: 'row', gap: 10 },
  controlHalf: { flex: 1 },
});
