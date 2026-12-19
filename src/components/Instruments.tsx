import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient as SvgGradient, Polygon, Polyline, Stop } from 'react-native-svg';
import { COLORS, glow } from '../theme';

/**
 * Instrumen visual NEXSENSE v0.3.0: radar sweep dengan blip anomali,
 * lampu EMF gaya K2, dan grafik garis live per sensor. Semua digambar
 * dari data sensor asli — blip radar berasal dari kejadian lonjakan yang
 * benar-benar tercatat, bukan animasi acak.
 */

export interface RadarBlip {
  /** 0..1 jarak dari pusat (skor/100). */
  radius: number;
  /** Sudut derajat, diturunkan dari sensor dominan. */
  angle: number;
  /** 0..1 umur relatif, makin tua makin pudar. */
  age: number;
}

export function Radar({
  score,
  blips,
  reduceMotion,
  size = 240,
}: {
  score: number | null;
  blips: RadarBlip[];
  reduceMotion: boolean;
  size?: number;
}): React.JSX.Element {
  const [angle, setAngle] = useState(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (reduceMotion) return;
    let last = Date.now();
    const step = (): void => {
      const now = Date.now();
      setAngle((a) => (a + ((now - last) / 1000) * 45) % 360);
      last = now;
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [reduceMotion]);

  const c = size / 2;
  const r = c - 6;
  const sweepRad = ((angle - 90) * Math.PI) / 180;
  const scoreColor =
    score === null ? COLORS.faint : score >= 60 ? COLORS.pink : score >= 35 ? COLORS.amber : COLORS.neon;

  return (
    <View style={styles.radarWrap}>
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={r + 4} stroke={COLORS.neon} strokeWidth={2.5} fill="rgba(0,40,90,0.35)" opacity={0.95} />
        {[1, 0.75, 0.5, 0.25].map((f) => (
          <Circle key={f} cx={c} cy={c} r={r * f} stroke={COLORS.borderBright} strokeWidth={1} fill="none" opacity={0.65} />
        ))}
        <Line x1={c - r} y1={c} x2={c + r} y2={c} stroke={COLORS.border} strokeWidth={1} />
        <Line x1={c} y1={c - r} x2={c} y2={c + r} stroke={COLORS.border} strokeWidth={1} />
        {/* Jejak sapuan: beberapa garis memudar di belakang garis utama */}
        {!reduceMotion
          ? [18, 36, 54].map((back, i) => {
              const rad = (((angle - back - 90) * Math.PI) / 180);
              return (
                <Line
                  key={back}
                  x1={c}
                  y1={c}
                  x2={c + r * Math.cos(rad)}
                  y2={c + r * Math.sin(rad)}
                  stroke={COLORS.cyan}
                  strokeWidth={2}
                  opacity={0.28 - i * 0.09}
                />
              );
            })
          : null}
        <Line
          x1={c}
          y1={c}
          x2={c + r * Math.cos(sweepRad)}
          y2={c + r * Math.sin(sweepRad)}
          stroke={COLORS.cyan}
          strokeWidth={2.5}
          opacity={0.9}
        />
        {blips.map((b, i) => {
          const rad = ((b.angle - 90) * Math.PI) / 180;
          const dist = r * Math.max(0.12, Math.min(1, b.radius));
          return (
            <Circle
              key={i}
              cx={c + dist * Math.cos(rad)}
              cy={c + dist * Math.sin(rad)}
              r={5}
              fill={COLORS.pink}
              opacity={Math.max(0.15, 1 - b.age)}
            />
          );
        })}
        <Circle cx={c} cy={c} r={4} fill={COLORS.cyan} />
      </Svg>
      <View pointerEvents="none" style={styles.radarCenter}>
        <Text style={[styles.radarScore, { color: scoreColor }]}>{score ?? '—'}</Text>
        <Text style={styles.radarLabel}>SKOR ANOMALI</Text>
      </View>
    </View>
  );
}

/**
 * Lampu EMF gaya K2 meter: 5 lampu bertingkat dari deviasi magnetometer
 * terhadap baseline (atau nilai absolut bila belum kalibrasi).
 * Ambang deviasi µT: 2 / 5 / 10 / 20 / 40.
 */
export function K2Lights({ deviationUt }: { deviationUt: number | null }): React.JSX.Element {
  const thresholds = [2, 5, 10, 20, 40];
  const colors = ['#22c55e', '#a3e635', '#facc15', '#fb923c', '#ef4444'];
  const labels = ['tenang', 'kecil', 'sedang', 'kuat', 'sangat kuat'];
  const active =
    deviationUt === null ? 0 : thresholds.filter((t) => deviationUt >= t).length;
  return (
    <View>
      <View style={styles.k2Row}>
        {colors.map((color, i) => (
          <View
            key={color}
            style={[
              styles.k2Lamp,
              {
                backgroundColor: i < active ? color : '#0b1e38',
                borderColor: color,
                shadowColor: color,
                shadowOpacity: i < active ? 0.9 : 0,
                shadowRadius: 10,
                elevation: i < active ? 6 : 0,
              },
            ]}
          />
        ))}
      </View>
      <Text style={styles.k2Caption}>
        {deviationUt === null
          ? 'Kalibrasi baseline untuk mengaktifkan lampu EMF'
          : `Deviasi medan magnet ${deviationUt.toFixed(1)} µT dari baseline — ${
              active === 0 ? 'tenang' : labels[active - 1]
            }`}
      </Text>
    </View>
  );
}

/** Grafik garis live dari riwayat nilai sensor. */
export function Sparkline({
  data,
  color = COLORS.cyan,
  height = 44,
  width = 300,
}: {
  data: number[];
  color?: string;
  height?: number;
  width?: number;
}): React.JSX.Element {
  if (data.length < 2) {
    return <View style={{ height }} />;
  }
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const points = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - 4 - ((v - min) / span) * (height - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <Defs>
        <SvgGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0.45} />
          <Stop offset="1" stopColor={color} stopOpacity={0.02} />
        </SvgGradient>
      </Defs>
      <Polygon points={`0,${height} ${points} ${width},${height}`} fill="url(#sparkFill)" />
      <Polyline points={points} fill="none" stroke={color} strokeWidth={2.5} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  radarWrap: { alignItems: 'center', justifyContent: 'center' },
  radarCenter: {
    position: 'absolute',
    alignItems: 'center',
    backgroundColor: 'rgba(2,6,23,0.55)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  radarScore: { fontSize: 60, fontWeight: '900', lineHeight: 66, textShadowColor: COLORS.neon, textShadowRadius: 22, textShadowOffset: { width: 0, height: 0 } },
  radarLabel: { color: COLORS.cyanSoft, letterSpacing: 2, fontSize: 10, fontWeight: '700' },
  k2Row: { flexDirection: 'row', gap: 10, justifyContent: 'center', paddingVertical: 6 },
  k2Lamp: { width: 40, height: 40, borderRadius: 20, borderWidth: 2.5 },
  k2Caption: { color: COLORS.body, fontSize: 13, textAlign: 'center', marginTop: 4 },
});
