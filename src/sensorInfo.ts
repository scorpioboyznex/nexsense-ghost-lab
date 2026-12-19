import type { SensorKey } from './anomaly';

/**
 * Penjelasan tiap instrumen untuk UI: apa yang diukur, satuannya, rentang
 * normalnya, dan arti angka yang sedang tampil. Ditulis untuk orang awam,
 * bukan insinyur — verdict Dony v0.2.0: "aplikasi ga jelasin masing-masing
 * fungsi dan angkanya".
 */
export interface SensorInfo {
  /** Nama instrumen gaya alat investigasi. */
  instrument: string;
  /** Apa yang sebenarnya diukur sensor ini. */
  what: string;
  /** Satuan + cara membacanya. */
  unitExplain: string;
  /** Rentang normal di ruangan biasa. */
  normalRange: string;
  /** Arti angka saat ini, bahasa awam. */
  interpret: (value: number) => string;
}

export const SENSOR_INFO: Record<SensorKey, SensorInfo> = {
  magnetometer: {
    instrument: 'EMF / Magnetometer',
    what: 'Mengukur kekuatan medan magnet di sekitar HP — gabungan medan magnet bumi dan medan dari elektronik/benda besi di dekatnya. Ini sensor yang sama dengan kompas HP.',
    unitExplain: 'Satuan µT (mikrotesla). Angka adalah kekuatan total medan magnet, bukan arah.',
    normalRange: 'Medan magnet bumi saja sekitar 25–65 µT tergantung lokasi. Di dalam ruangan biasa umumnya 30–60 µT.',
    interpret: (v) =>
      v < 20
        ? `${v.toFixed(1)} µT — lebih rendah dari medan bumi biasa. Mungkin HP dekat bahan yang melemahkan medan, atau sensor belum terkalibrasi. Putar HP membentuk angka 8 untuk kalibrasi kompas.`
        : v <= 70
          ? `${v.toFixed(1)} µT — rentang normal medan magnet bumi. Tidak ada sumber magnet kuat di dekat HP.`
          : v <= 150
            ? `${v.toFixed(1)} µT — di atas normal. Ada elektronik, speaker, atau benda besi cukup dekat dengan HP.`
            : `${v.toFixed(1)} µT — jauh di atas normal. HP sangat dekat magnet/speaker/motor listrik. Ini penyebab biasa paling umum lonjakan EMF.`,
  },
  akselerometer: {
    instrument: 'Getaran / Akselerometer',
    what: 'Mengukur percepatan dan getaran HP, termasuk gravitasi bumi. Dipakai juga sebagai geophone: HP diletakkan di permukaan, getaran permukaan terbaca di sini.',
    unitExplain: 'Satuan g (gravitasi bumi). HP diam di meja selalu membaca sekitar 1,00 g karena gravitasi.',
    normalRange: 'Diam: ~1,00 g. Digoyang pelan: 1,1–1,5 g. Jatuh/terbentur: di atas 2 g sesaat.',
    interpret: (v) =>
      v < 0.9
        ? `${v.toFixed(2)} g — di bawah gravitasi normal, HP mungkin sedang bergerak turun/jatuh sesaat.`
        : v <= 1.05
          ? `${v.toFixed(2)} g — HP diam. Ini angka normal saat HP diletakkan di permukaan stabil.`
          : v <= 1.5
            ? `${v.toFixed(2)} g — ada gerakan/getaran ringan: HP tersenggol, permukaan bergetar, atau langkah kaki di dekatnya.`
            : `${v.toFixed(2)} g — gerakan kuat. HP sedang digerakkan atau terbentur.`,
  },
  giroskop: {
    instrument: 'Rotasi / Giroskop',
    what: 'Mengukur kecepatan HP berputar pada porosnya. Berbeda dari akselerometer yang mengukur geseran/getaran, giroskop hanya bereaksi saat HP diputar/dimiringkan.',
    unitExplain: 'Satuan rad/s (radian per detik). 1 rad/s ≈ HP berputar 57 derajat per detik.',
    normalRange: 'HP diam: mendekati 0,00 rad/s. Dipegang tangan: 0,05–0,5 rad/s. Diputar cepat: di atas 2 rad/s.',
    interpret: (v) =>
      v <= 0.03
        ? `${v.toFixed(2)} rad/s — HP tidak berputar. Normal saat HP diletakkan diam.`
        : v <= 0.5
          ? `${v.toFixed(2)} rad/s — HP bergerak/berputar pelan, misalnya dipegang atau permukaan tidak stabil.`
          : `${v.toFixed(2)} rad/s — HP sedang diputar cukup cepat.`,
  },
  barometer: {
    instrument: 'Tekanan Udara / Barometer',
    what: 'Mengukur tekanan udara di ruangan. Tekanan berubah karena cuaca, pintu/AC, dan ketinggian — naik satu lantai saja tekanan turun terukur.',
    unitExplain: 'Satuan hPa (hektopascal). Tekanan permukaan laut standar 1013 hPa.',
    normalRange: 'Di dataran rendah Indonesia umumnya 1005–1015 hPa. Di pegunungan bisa 850–950 hPa. Yang penting bukan angkanya, tapi perubahannya.',
    interpret: (v) =>
      `${v.toFixed(1)} hPa — ${v > 1000 ? 'tekanan khas dataran rendah' : v > 900 ? 'tekanan khas daerah agak tinggi' : 'tekanan khas pegunungan'}. Perubahan mendadak di atas ~0,3 hPa biasanya pintu/AC atau HP berpindah ketinggian, bukan hal gaib.`,
  },
  cahaya: {
    instrument: 'Cahaya / Light Sensor',
    what: 'Mengukur terang cahaya yang mengenai HP. Sensor yang sama yang mengatur kecerahan layar otomatis.',
    unitExplain: 'Satuan lux. Makin besar, makin terang.',
    normalRange: 'Gelap total ~0 lux · kamar malam redup 1–10 · ruang keluarga 50–150 · kantor 300–500 · luar ruangan siang 10.000+ lux.',
    interpret: (v) =>
      v < 1
        ? `${Math.round(v)} lux — gelap total atau sensor tertutup.`
        : v < 10
          ? `${Math.round(v)} lux — sangat redup, seperti kamar malam dengan cahaya kecil.`
          : v < 150
            ? `${Math.round(v)} lux — cahaya ruangan biasa di malam hari.`
            : v < 600
              ? `${Math.round(v)} lux — terang seperti kantor/ruangan berlampu penuh.`
              : `${Math.round(v)} lux — sangat terang, khas dekat jendela siang atau luar ruangan.`,
  },
};

/** Penjelasan skor anomali untuk panel '?' dan Panduan. */
export const SCORE_EXPLAIN =
  'Skor anomali 0–100 mengukur seberapa jauh sensor sekarang menyimpang dari baseline ruangan yang lo kalibrasi 30 detik. Rumus sederhananya: tiap sensor dihitung deviasinya (selisih dari rata-rata baseline dibagi sebaran normalnya), lalu digabung berbobot — magnetometer paling berat — dan dipadatkan ke skala 0–100. Skor 0–20 = ruangan stabil. 20–50 = ada perubahan kecil. 50–75 = perubahan jelas, cek panel Jelaskan Ini. Di atas 75 = perubahan besar, hampir selalu ada penyebab fisik dekat HP. Skor ini TIDAK mengukur keberadaan jin/hantu — tidak ada sensor HP yang bisa itu.';
