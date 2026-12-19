import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SCORE_EXPLAIN, SENSOR_INFO } from '../sensorInfo';
import { ALL_SENSORS } from './LabScreen';
import { COLORS, ui } from '../theme';

interface Section {
  title: string;
  body: string[];
}

const SECTIONS: Section[] = [
  {
    title: '1. Mulai investigasi yang benar',
    body: [
      'Letakkan HP diam di meja/lantai, jauh dari speaker, kulkas, dan charger. Tekan "Kalibrasi baseline 30 detik" di tab Lab dan jangan sentuh HP selama prosesnya.',
      'Baseline adalah potret kondisi ruangan saat tenang. Semua skor sesudahnya mengukur perubahan dari potret itu. Pindah ruangan = kalibrasi ulang.',
      'Tekan "Mulai sesi investigasi" agar lonjakan dan gerakan kamera tercatat, lalu akhiri sesi untuk menyimpannya sebagai berkas kasus di tab Kasus.',
      'Catat penyebab biasa selama sesi: siapa yang lewat, AC menyala, kendaraan di luar. Catatan itu yang membuat data lo berguna.',
    ],
  },
  {
    title: '2. Membaca skor anomali',
    body: [SCORE_EXPLAIN],
  },
  {
    title: '3. EMF Meter (lampu K2)',
    body: [
      'Lima lampu menyala mengikuti deviasi medan magnet dari baseline: hijau tenang (<2 µT), lalu 5, 10, 20, dan merah sangat kuat (40+ µT).',
      'Uji sendiri: dekatkan HP ke speaker atau kulkas, lampu naik. Jauhkan, lampu turun. Itulah yang diukur alat ini — medan magnet elektronik dan besi.',
      'Medan magnet bumi normal 25–65 µT. Angka absolut di panel Magnetometer menunjukkan totalnya; lampu K2 menunjukkan perubahannya dari baseline.',
    ],
  },
  {
    title: '4. REM Pod (alarm jaga)',
    body: [
      'Aktifkan REM Pod, pilih ambang sensitivitas (40 peka, 60 sedang, 80 hanya perubahan besar), letakkan HP diam, lalu tinggalkan ruangan atau diamkan suasana.',
      'Alarm bunyi + getar bila skor melewati ambang, maksimal sekali per 6 detik. Jumlah bunyi tercatat di tombolnya.',
      'Alarm berbunyi berarti sensor berubah. Periksa penyebab biasa dulu: hewan peliharaan, getaran kendaraan, elektronik menyala otomatis, cahaya berubah.',
    ],
  },
  {
    title: '5. Geophone (getaran permukaan)',
    body: [
      'Letakkan HP rata di permukaan yang ingin dipantau: meja, lantai, tangga. Grafik menunjukkan getaran akselerometer secara langsung.',
      'HP diam membaca ~1,00 g (gravitasi). Garis yang melonjak berarti permukaan bergetar — langkah kaki di ruangan sebelah pun terbaca.',
      'Berguna untuk membedakan "ada bunyi" dari "ada getaran": bandingkan grafik geophone dengan rekaman EVP pada waktu yang sama.',
    ],
  },
  {
    title: '6. Kamera Ghost Detector (SLS)',
    body: [
      'Ghost Cam memakai model pose MediaPipe asli yang berjalan lokal di HP (33 titik tubuh). Skeleton neon HANYA muncul saat model menemukan bentuk mirip manusia — ruangan kosong tidak ada stickman, hanya status MEMINDAI.',
      'Angka keyakinan adalah rata-rata visibilitas titik tubuh model. Sensitivitas mengatur ambang: 0,3 longgar (lebih sering salah tafsir furnitur/gantungan baju sebagai orang), 0,7 ketat. Skeleton yang muncul di ruangan kosong hampir selalu benda mirip orang — periksa bendanya, itu bukan bukti hantu.',
      'Filter: Night Vision (hijau), Red Light (merah, menjaga adaptasi mata gelap), Thermal-style (oranye). Semuanya tint visual — HP tidak punya inframerah atau sensor panas, gelap total tetap gelap tanpa senter.',
      'Mode Rekam menyediakan senter, rekam video, dan foto bukti bercap waktu (kamera pose tidak punya torch). Video direkam tanpa overlay skeleton.',
    ],
  },
  {
    title: '7. Perekam EVP',
    body: [
      'Rekam di ruangan sunyi: ajukan pertanyaan, beri jeda 10–15 detik, ulangi. Dengarkan ulang dengan headphone.',
      'Grafik level menunjukkan keras suara dari metering mikrofon (dBFS: 0 paling keras, -60 nyaris sunyi). Ini bukan spektrogram frekuensi.',
      'Aplikasi sengaja tidak mentranskripsi dengan AI: model transkripsi terbukti mengarang kata pada audio sunyi. Nilai rekaman tanpa sugesti kata apa yang "seharusnya" terdengar.',
    ],
  },
  {
    title: '8. Spirit Box',
    body: [
      'Sweep noise radio berjalan dan kata dari bank 500+ kata Indonesia diucapkan saat skor anomali melewati 45. Pemicu tiap kata ditampilkan: sensor apa yang berubah dan skornya.',
      'Ini simulasi hiburan berlabel jelas. Kata dipilih rumus matematika dari angka sensor; bukan pesan dari siapa pun.',
      'Kalibrasi baseline dulu agar pemicu otomatis bekerja. Tombol manual selalu tersedia dan pemicunya tertulis "manual".',
    ],
  },
  {
    title: '9. Berkas Kasus (Case Files)',
    body: [
      'Setiap sesi yang diakhiri menjadi berkas kasus di tab Kasus. Beri judul, lokasi, dan catatan investigator agar bisa dibedakan.',
      'Ekspor CSV berisi cuplikan skor, lonjakan, dan kejadian gerakan dengan cap waktu untuk dianalisis di spreadsheet. Ringkasan teks bisa dibagikan langsung.',
      'Semua data lokal di HP ini. Tombol hapus semua data menghapus jurnal, rekaman, video, dan foto bukti secara permanen.',
    ],
  },
  {
    title: '10. Keamanan & etika',
    body: [
      'Jangan masuk properti orang tanpa izin. Jangan investigasi sendirian di tempat berbahaya: bangunan rapuh, sumur, tepi jurang, area listrik.',
      'Ruangan tertutup dengan bau aneh, pusing, atau mual bisa berarti karbon monoksida dari pembakaran tidak sempurna — keluar, ventilasi, hubungi petugas. Itu penjelasan medis untuk banyak "gangguan" klasik.',
      'Minta izin sebelum merekam orang lain. Jangan menakut-nakuti penghuni rumah atau menjual "pembersihan" — aplikasi ini alat ukur dan hiburan, bukan jasa pengusiran.',
      'Kalau pengalaman di rumah mengganggu tidur/kesehatan mental, bicarakan dengan orang tepercaya dan tenaga kesehatan. Data sensor tidak menggantikan bantuan manusia.',
    ],
  },
];

export default function GuideScreen({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <Pressable onPress={onClose} accessibilityRole="button">
        <Text style={ui.link}>← Kembali</Text>
      </Pressable>
      <Text style={ui.title}>Panduan NEXSENSE</Text>
      <Text style={ui.honest}>
        Panduan lengkap semua instrumen: fungsi, angka, rentang normal, dan penyebab biasa.
        Ketuk judul untuk membuka.
      </Text>

      {SECTIONS.map((section, i) => (
        <View key={section.title} style={styles.section}>
          <Pressable onPress={() => setOpen(open === i ? null : i)} accessibilityRole="button">
            <Text style={styles.sectionHead}>
              {open === i ? '▾' : '▸'} {section.title}
            </Text>
          </Pressable>
          {open === i
            ? section.body.map((line) => (
                <Text key={line.slice(0, 40)} style={styles.body}>
                  {line}
                </Text>
              ))
            : null}
        </View>
      ))}

      <Text style={ui.sectionTitle}>Kamus sensor</Text>
      {ALL_SENSORS.map((key) => {
        const info = SENSOR_INFO[key];
        return (
          <View key={key} style={styles.section}>
            <Text style={styles.sectionHead}>{info.instrument}</Text>
            <Text style={styles.body}>{info.what}</Text>
            <Text style={styles.body}>{info.unitExplain}</Text>
            <Text style={styles.body}>Rentang normal: {info.normalRange}</Text>
          </View>
        );
      })}

      <Text style={ui.footer}>Silent. Loyal. Next. — Scorpio Boyz Nex</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: COLORS.card, borderRadius: 16, padding: 16, marginTop: 12,
    borderWidth: 1, borderColor: COLORS.border,
  },
  sectionHead: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  body: { color: COLORS.body, fontSize: 14, lineHeight: 21, marginTop: 8 },
});
