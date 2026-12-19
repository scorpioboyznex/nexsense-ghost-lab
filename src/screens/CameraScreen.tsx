import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as FileSystem from 'expo-file-system/legacy';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { PoseCamera, useCameraPermission, type PoseFrame } from 'react-native-pose-detection';
import { COLORS, glow } from '../theme';

type Props = {
  onMotionEvent: (score: number) => void;
  active: boolean;
  anomalyScore: number | null;
  emfUt: number | null;
  reduceMotion: boolean;
};

const FILTERS = [
  { key: 'normal', label: 'Normal', tint: 'transparent' },
  { key: 'night', label: 'Night Vision', tint: 'rgba(0,255,120,0.20)' },
  { key: 'red', label: 'Red Light', tint: 'rgba(255,30,60,0.22)' },
  { key: 'thermal', label: 'Thermal-style', tint: 'rgba(255,120,0,0.22)' },
] as const;

export default function CameraScreen({ onMotionEvent, active, anomalyScore, emfUt }: Props): React.JSX.Element {
  const posePerm = useCameraPermission();
  const [camPerm, requestCamPerm] = useCameraPermissions();
  const [, requestMicPerm] = useMicrophonePermissions();
  const [mode, setMode] = useState<'sls' | 'rekam'>('sls');
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [filterIdx, setFilterIdx] = useState(1);
  const [detection, setDetection] = useState(true);
  const [sensitivity, setSensitivity] = useState(0.5);
  const [poseSeen, setPoseSeen] = useState(false);
  const [poseScore, setPoseScore] = useState(0);
  const [torch, setTorch] = useState(false);
  const [recording, setRecording] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [clock, setClock] = useState('');
  const lastPoseAt = useRef(0);
  const lastEventAt = useRef(0);
  const recordCam = useRef<CameraView>(null);
  const filter = FILTERS[filterIdx] ?? FILTERS[0];

  useEffect(() => {
    const tick = (): void => setClock(new Date().toLocaleTimeString('id-ID'));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      if (Date.now() - lastPoseAt.current > 1200) setPoseSeen(false);
    }, 400);
    return () => clearInterval(id);
  }, []);

  const onPose = useCallback(
    (frame: PoseFrame): void => {
      const lm = frame.landmarks;
      if (!lm || lm.length < 33 * 4) return;
      let vis = 0;
      let count = 0;
      for (let i = 3; i < lm.length; i += 4) {
        const v = lm[i] ?? 0;
        if (v > 0.5) { vis += v; count += 1; }
      }
      if (count < 8) return;
      const score = Math.round((vis / count) * 100);
      lastPoseAt.current = Date.now();
      setPoseSeen(true);
      setPoseScore(score);
      if (Date.now() - lastEventAt.current > 8000) {
        lastEventAt.current = Date.now();
        onMotionEvent(score);
      }
    },
    [onMotionEvent],
  );

  const takePhoto = async (): Promise<void> => {
    try {
      const photo = await recordCam.current?.takePictureAsync({ quality: 0.7 });
      if (!photo?.uri) return;
      const dir = `${FileSystem.documentDirectory}bukti/`;
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => undefined);
      await FileSystem.copyAsync({ from: photo.uri, to: `${dir}bukti-${Date.now()}.jpg` });
      setNotice('Foto bukti tersimpan lokal dengan cap waktu di nama file.');
    } catch {
      setNotice('Foto gagal disimpan.');
    }
  };

  const toggleRecord = async (): Promise<void> => {
    if (recording) { recordCam.current?.stopRecording(); return; }
    const mic = await requestMicPerm();
    if (!mic.granted) { Alert.alert('Izin mikrofon', 'Rekam video butuh izin mikrofon untuk suara.'); return; }
    setRecording(true);
    try {
      const video = await recordCam.current?.recordAsync({ maxDuration: 300 });
      if (video?.uri) {
        const dir = `${FileSystem.documentDirectory}video/`;
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => undefined);
        await FileSystem.copyAsync({ from: video.uri, to: `${dir}video-${Date.now()}.mp4` });
        setNotice('Video tersimpan lokal (tanpa overlay skeleton).');
      }
    } catch {
      setNotice('Rekaman berhenti / gagal.');
    } finally {
      setRecording(false);
    }
  };

  if (!posePerm.granted && !camPerm?.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>GHOST CAM</Text>
        <Text style={styles.body}>
          Kamera dipakai untuk deteksi bentuk manusia (model pose MediaPipe berjalan lokal di HP,
          gambar tidak dikirim ke mana pun). Skeleton hanya muncul bila model menemukan bentuk
          mirip manusia.
        </Text>
        <Pressable style={styles.bigBtn} onPress={() => { void requestCamPerm(); }} accessibilityRole="button">
          <Text style={styles.bigBtnText}>Izinkan Kamera</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.viewfinder}>
        {mode === 'sls' ? (
          <PoseCamera
            style={StyleSheet.absoluteFill}
            facing={facing}
            active={active}
            detection={detection}
            maxPoses={2}
            minConfidence={sensitivity}
            profile="efficient"
            overlay={{ color: '#39FF88', lineWidth: 4, pointRadius: 5 }}
            data={{ mode: 'throttled', throttleMs: 200 }}
            onPose={onPose}
            onError={(e) => setNotice(`Pose: ${e.message}`)}
          />
        ) : (
          <CameraView ref={recordCam} style={StyleSheet.absoluteFill} facing={facing} mode="video" enableTorch={torch} />
        )}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: filter.tint }]} />
        <View pointerEvents="none" style={styles.hudTop}>
          <Text style={styles.live}>● {recording ? 'REC' : 'LIVE'} {clock}</Text>
          <Text style={styles.hudText}>{filter.label}</Text>
        </View>
        <View pointerEvents="none" style={styles.reticle} />
        <View pointerEvents="none" style={styles.hudBottom}>
          <Text style={[styles.status, poseSeen && styles.statusHit]}>
            {mode === 'rekam'
              ? 'MODE REKAM'
              : !detection
                ? 'DETEKSI MATI'
                : poseSeen
                  ? `BENTUK MANUSIA TERDETEKSI · keyakinan ${poseScore}%`
                  : 'MEMINDAI BENTUK MANUSIA…'}
          </Text>
          <Text style={styles.hudText}>
            Skor anomali {anomalyScore === null ? '— (kalibrasi dulu)' : anomalyScore} · EMF{' '}
            {emfUt === null ? '—' : `${emfUt.toFixed(1)} µT`}
          </Text>
        </View>
      </View>

      <Text style={styles.honest}>
        Skeleton digambar model pose MediaPipe hanya saat bentuk mirip manusia terdeteksi —
        ruangan kosong tidak ada stickman. Model bisa salah tafsir furnitur/benda sebagai orang;
        itu bukan bukti hantu. Filter adalah tint visual, bukan inframerah/thermal asli.
      </Text>
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      <View style={styles.controls}>
        <Ctl label={mode === 'sls' ? 'SLS Pose' : 'Rekam'} active onPress={() => setMode(mode === 'sls' ? 'rekam' : 'sls')} />
        <Ctl label="Filter" onPress={() => setFilterIdx((filterIdx + 1) % FILTERS.length)} />
        <Ctl label={facing === 'back' ? 'Belakang' : 'Depan'} onPress={() => setFacing(facing === 'back' ? 'front' : 'back')} />
        {mode === 'sls' ? (
          <>
            <Ctl label={detection ? 'Deteksi ON' : 'Deteksi OFF'} active={detection} onPress={() => setDetection(!detection)} />
            <Ctl label={`Sens ${sensitivity.toFixed(1)}`} onPress={() => setSensitivity(sensitivity >= 0.7 ? 0.3 : sensitivity + 0.2)} />
          </>
        ) : (
          <>
            <Ctl label={torch ? 'Senter ON' : 'Senter'} active={torch} onPress={() => setTorch(!torch)} />
            <Ctl label={recording ? 'Stop' : 'Rekam'} active={recording} onPress={() => void toggleRecord()} />
            <Ctl label="Foto" onPress={() => void takePhoto()} />
          </>
        )}
      </View>
      <Text style={styles.hint}>
        Sensitivitas = ambang keyakinan model (0,3 longgar–0,7 ketat). Senter/rekam/foto ada di
        Mode Rekam karena kamera pose tidak menyediakan torch.
      </Text>
    </View>
  );
}

function Ctl({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }): React.JSX.Element {
  return (
    <Pressable style={[styles.ctl, active && styles.ctlActive]} onPress={onPress} accessibilityRole="button">
      <Text style={[styles.ctlText, active && styles.ctlTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 12, paddingTop: 8, gap: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  title: { color: '#fff', fontSize: 34, fontWeight: '900', letterSpacing: 3, textShadowColor: COLORS.neon, textShadowRadius: 16 },
  body: { color: COLORS.muted, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  bigBtn: { backgroundColor: 'rgba(0,229,255,0.18)', borderWidth: 2, borderColor: COLORS.neon, borderRadius: 16, paddingHorizontal: 26, paddingVertical: 14, ...glow(COLORS.neon, 16, 0.8) },
  bigBtnText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  viewfinder: { flex: 1, borderRadius: 20, overflow: 'hidden', borderWidth: 2, borderColor: COLORS.neon, backgroundColor: '#000', ...glow(COLORS.neon, 18, 0.6) },
  hudTop: { position: 'absolute', top: 10, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
  live: { color: '#FF4D6D', fontWeight: '900', letterSpacing: 1 },
  hudText: { color: '#BFF3FF', fontSize: 12, fontWeight: '700' },
  reticle: { position: 'absolute', alignSelf: 'center', top: '42%', width: 54, height: 54, borderWidth: 1.5, borderColor: 'rgba(0,229,255,0.55)', borderRadius: 27 },
  hudBottom: { position: 'absolute', bottom: 10, left: 12, right: 12, gap: 2 },
  status: { color: COLORS.neon, fontWeight: '900', letterSpacing: 1, fontSize: 13 },
  statusHit: { color: '#39FF88', textShadowColor: '#39FF88', textShadowRadius: 10 },
  honest: { color: COLORS.muted, fontSize: 12, lineHeight: 17 },
  notice: { color: '#FFE082', fontSize: 13 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  ctl: { borderWidth: 1.5, borderColor: 'rgba(0,229,255,0.45)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: 'rgba(4,20,52,0.9)' },
  ctlActive: { borderColor: COLORS.neon, backgroundColor: 'rgba(0,229,255,0.20)', ...glow(COLORS.neon, 12, 0.8) },
  ctlText: { color: COLORS.muted, fontWeight: '800', fontSize: 13 },
  ctlTextActive: { color: '#fff' },
  hint: { color: COLORS.muted, fontSize: 11, textAlign: 'center', paddingBottom: 4 },
});
