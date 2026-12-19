/**
 * Mesin skor anomali NEXSENSE.
 *
 * Konsep jujur: skor ini mengukur seberapa jauh pembacaan sensor saat ini
 * menyimpang dari baseline ruangan yang dikalibrasi pengguna. Skor tinggi
 * berarti "ada yang berubah di lingkungan / posisi HP", BUKAN bukti
 * keberadaan jin, hantu, atau roh.
 *
 * Formula per sensor:
 *   z = |nilai_sekarang - rata_rata_baseline| / max(simpangan_baku_baseline, lantai)
 * Lantai (floor) mencegah pembagian oleh simpangan yang nyaris nol saat
 * ruangan sangat stabil, yang akan membuat perubahan kecil terlihat raksasa.
 *
 * Skor gabungan: rata-rata z berbobot dari sensor yang tersedia, dipetakan
 * ke 0-100 dengan kurva jenuh  100 * (1 - exp(-zRataRata / 3))
 * sehingga z=0 -> 0, z=3 -> ~63, z=6 -> ~86, z=10 -> ~96.
 */

export type SensorKey = 'magnetometer' | 'akselerometer' | 'giroskop' | 'barometer' | 'cahaya';

export interface BaselineStat {
  mean: number;
  std: number;
  samples: number;
}

export type Baseline = Partial<Record<SensorKey, BaselineStat>>;

/** Lantai simpangan baku per sensor, dalam satuan masing-masing. */
const STD_FLOOR: Record<SensorKey, number> = {
  magnetometer: 1.5, // µT
  akselerometer: 0.02, // g
  giroskop: 0.01, // rad/s
  barometer: 0.05, // hPa
  cahaya: 2, // lux
};

/** Bobot kontribusi tiap sensor ke skor gabungan. */
const WEIGHT: Record<SensorKey, number> = {
  magnetometer: 3,
  akselerometer: 2,
  giroskop: 1.5,
  barometer: 1,
  cahaya: 1.5,
};

export function computeBaseline(samples: Partial<Record<SensorKey, number[]>>): Baseline {
  const baseline: Baseline = {};
  (Object.keys(samples) as SensorKey[]).forEach((key) => {
    const values = (samples[key] ?? []).filter((v) => Number.isFinite(v));
    if (values.length < 5) return;
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
    baseline[key] = { mean, std: Math.sqrt(variance), samples: values.length };
  });
  return baseline;
}

export interface AnomalyResult {
  /** 0-100 */
  score: number;
  /** Sensor dengan deviasi z terbesar, atau null bila belum ada baseline. */
  dominant: SensorKey | null;
  /** Deviasi z per sensor yang punya baseline dan nilai saat ini. */
  zScores: Partial<Record<SensorKey, number>>;
}

export function computeAnomaly(
  current: Partial<Record<SensorKey, number>>,
  baseline: Baseline,
): AnomalyResult {
  const zScores: Partial<Record<SensorKey, number>> = {};
  let weightedSum = 0;
  let weightTotal = 0;
  let dominant: SensorKey | null = null;
  let dominantZ = -1;

  (Object.keys(baseline) as SensorKey[]).forEach((key) => {
    const stat = baseline[key];
    const value = current[key];
    if (!stat || value === undefined || !Number.isFinite(value)) return;
    if (!Number.isFinite(stat.mean) || !Number.isFinite(stat.std)) return;
    const z = Math.abs(value - stat.mean) / Math.max(stat.std, STD_FLOOR[key]);
    zScores[key] = z;
    weightedSum += z * WEIGHT[key];
    weightTotal += WEIGHT[key];
    if (z > dominantZ) {
      dominantZ = z;
      dominant = key;
    }
  });

  if (weightTotal === 0) return { score: 0, dominant: null, zScores };
  const zAvg = weightedSum / weightTotal;
  if (!Number.isFinite(zAvg)) return { score: 0, dominant: null, zScores };
  const score = Math.min(100, Math.max(0, Math.round(100 * (1 - Math.exp(-zAvg / 3)))));
  return { score, dominant, zScores };
}

/** Penyebab biasa paling mungkin per sensor — inti panel "Jelaskan Ini". */
export const EXPLANATIONS: Record<SensorKey, string[]> = {
  magnetometer: [
    'HP dekat elektronik, speaker, motor listrik, atau kabel berarus — medan magnetnya jauh lebih kuat dari medan bumi.',
    'HP dekat benda besi/baja: rangka pintu, kulkas, pagar, kendaraan.',
    'Magnet pada casing HP atau aksesori magnetik (mount, dompet magnet).',
    'HP baru saja diputar/dipindah — arah hadap terhadap medan magnet bumi berubah.',
  ],
  akselerometer: [
    'HP bergerak, tersenggol, atau diletakkan di permukaan yang bergetar (meja dekat kipas, lantai dekat langkah kaki).',
    'Getaran kendaraan, mesin cuci, atau AC di ruangan sebelah.',
    'HP berubah posisi/tilt sehingga komponen gravitasi di sumbu berubah.',
  ],
  giroskop: [
    'HP sedang diputar atau digeser — giroskop memang mengukur rotasi HP itu sendiri.',
    'Permukaan tempat HP diletakkan tidak stabil atau ikut bergetar.',
  ],
  barometer: [
    'Pintu/jendela dibuka-ditutup atau AC menyala — tekanan ruangan berubah sesaat.',
    'Perubahan cuaca di luar ruangan (tekanan udara memang naik-turun perlahan).',
    'HP berpindah lantai/ketinggian — tekanan turun sekitar 0,12 hPa per meter naik.',
  ],
  cahaya: [
    'Lampu ruangan berubah, layar TV menyala, atau ada orang lewat menghalangi cahaya.',
    'Cahaya kendaraan lewat, kilat, atau pantulan dari benda bergerak.',
    'Sensor tertutup jari/casing sesaat lalu terbuka lagi.',
  ],
};

export const SENSOR_LABEL: Record<SensorKey, string> = {
  magnetometer: 'Magnetometer',
  akselerometer: 'Akselerometer',
  giroskop: 'Giroskop',
  barometer: 'Barometer',
  cahaya: 'Sensor Cahaya',
};

export const SENSOR_UNIT: Record<SensorKey, string> = {
  magnetometer: 'µT',
  akselerometer: 'g',
  giroskop: 'rad/s',
  barometer: 'hPa',
  cahaya: 'lux',
};
