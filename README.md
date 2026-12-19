# NEXSENSE — Ghost Hunt Lab

Aplikasi investigasi anomali multi-sensor oleh **Scorpio Boyz Nex**.
Tagline: *Silent. Loyal. Next.* Identitas visual: **3D blue neon glowing cyberpunk**.

## v0.5.0 — Ghost Cam pose detection asli

- Skeleton MediaPipe (react-native-pose-detection, model lite) HANYA muncul saat bentuk mirip manusia terdeteksi; figur idle persisten v0.4 dihapus.
- Tombol Kembali + hardware back Android ke Lab.
- Ghost Cam full-screen HUD ringkas, kontrol filter/facing/deteksi/sensitivitas + Mode Rekam (senter/video/foto).

## v0.4.0 — Ghost Cam jadi bintang

- Tab **Ghost Cam** + tombol hero besar **BUKA GHOST CAM** di Lab.
- Viewfinder full-bleed dengan HUD permanen: reticle tengah, corner brackets,
  scanline bergerak, status LIVE + jam, skor anomali + EMF µT + gerakan +
  kecerahan live di overlay, grid perspektif lantai 3D.
- Figur SLS persisten: siluet stick-figure neon selalu tampil (idle redup
  bernapas berlabel MEMINDAI…, berpindah + glow hijau menguat saat gerakan
  terdeteksi). Figur adalah visualisasi deteksi gerakan, bukan bukti hantu.
- Tampilan 3D neon di seluruh app: gradien midnight→biru, panel kaca
  bergradien dengan rim light + glow berwarna, radar tilt perspektif,
  tombol hero timbul miring bercahaya, tab bar neon. Reduced-motion
  mematikan scanline/pulse.

## Konsep jujur (penting)

NEXSENSE **bukan** detektor jin, hantu, atau roh, dan tidak mengklaim bisa
mendeteksi atau berkomunikasi dengan makhluk gaib.

Yang dilakukan aplikasi ini:

1. Membaca sensor asli HP: magnetometer (µT), akselerometer (g),
   giroskop (rad/s), barometer (hPa), sensor cahaya (lux, Android saja).
2. Mengkalibrasi **baseline** ruangan selama 30 detik saat HP diam.
3. Menghitung **skor anomali 0–100** dari deviasi pembacaan saat ini
   terhadap baseline itu.
4. Menjelaskan penyebab biasa paling mungkin dari lonjakan lewat panel
   **"Jelaskan Ini"** (elektronik dekat HP, HP bergerak, tekanan udara
   berubah, cahaya berubah, dan sebagainya).
5. Mencatat timeline lonjakan dan jurnal sesi secara lokal, bisa diekspor
   sebagai CSV.
6. Menyediakan **mode simulasi bank kata** yang dilabeli terang-terangan:
   *"Simulasi hiburan — kata dipilih dari bank kata berdasarkan perubahan
   sensor, bukan komunikasi roh."*
7. **Kamera malam** (tab Kamera): pratinjau kamera belakang, senter,
   tint mode malam, rekam video lokal, dan **deteksi gerakan antar-frame**
   yang benar-benar jalan — foto berkala ~0,7 detik kualitas rendah
   di-decode lalu diringkas jadi grid kecerahan 16x12; skor gerakan adalah
   rata-rata selisih kecerahan antar-frame (`src/motion.ts`). Foto analisis
   tidak disimpan. Kejadian gerakan signifikan dicatat ke timeline sesi.
8. **Perekam EVP** (tab EVP): rekam audio sesi, grafik level suara
   real-time dari metering mikrofon, putar ulang, bagikan, hapus, daftar
   rekaman lokal. Tanpa transkripsi AI — model transkripsi terbukti
   berhalusinasi kata pada audio sunyi.
9. **Jurnal sesi** (tab Jurnal): ringkasan sesi (durasi, skor puncak,
   lonjakan sensor, kejadian gerakan) yang bisa dibagikan sebagai teks,
   plus ekspor CSV.
10. Onboarding singkat + halaman **Tentang & Etika** (kejujuran konsep,
    peringatan karbon monoksida, izin properti, privasi data lokal).

Navigasi tab: **Lab · Kamera · EVP · Spirit · Kasus · Panduan**.

## v0.3.0 — upgrade besar (verdict Dony: v0.2.0 terasa AI slop)

- **Dashboard instrumen**: radar sweep animasi dengan blip dari lonjakan
  tercatat (jarak = skor, arah = sensor), lampu EMF gaya K2 5 tingkat dari
  deviasi magnetometer, grafik garis live per sensor, tipografi besar.
  Reduced-motion: radar diam.
- **Penjelasan tiap fungsi & angka**: panel per sensor berisi apa yang
  diukur, satuan, rentang normal, arti angka saat ini, dan penyebab biasa
  (`src/sensorInfo.ts`); tombol `?` per instrumen + skor; halaman
  **Panduan** lengkap Bahasa Indonesia (10 bab + kamus sensor).
- **Kamera Ghost Detector (SLS)**: figur garis + kotak pelacak di area
  gerakan terbesar dari grid antar-frame (`motionCluster`), filter
  Night Vision / Red Light / Thermal-style (tint visual berlabel, bukan
  inframerah/thermal asli), senter, rekam video, foto bukti cap waktu.
  Label jujur di layar: figur dari deteksi gerakan, bukan bukti hantu.
- **Spirit Box**: sweep noise radio lokal (`assets/sweep.wav`, sintesis
  `scripts/make-audio.py`) + bank 500+ kata Indonesia/folklore yang
  diucapkan via `expo-speech` saat skor anomali melewati 45; pemicu tiap
  kata ditampilkan. Label hiburan jelas.
- **REM Pod alarm**: mode jaga, bunyi (`assets/alarm.wav`) + getar saat
  skor melewati ambang 40/60/80.
- **Geophone**: grafik getaran akselerometer sensitif untuk permukaan.
- **Berkas Kasus**: sesi jadi case file dengan judul, lokasi, catatan
  investigator, ringkasan + ekspor CSV.

Skor tinggi berarti lingkungan atau posisi HP berubah. Itu saja.

## Formula skor anomali

Per sensor:

```
z = |nilai_sekarang - rata_rata_baseline| / max(simpangan_baku_baseline, lantai)
```

Lantai simpangan baku per sensor mencegah perubahan kecil terlihat raksasa
saat ruangan sangat stabil. Skor gabungan adalah rata-rata z berbobot
(magnetometer bobot terbesar) yang dipetakan ke 0–100 dengan kurva jenuh
`100 * (1 - exp(-zRataRata / 3))`. Detail dan alasannya ada di
`src/anomaly.ts`.

## Stack

- Expo SDK 58 + React Native 0.88 + React 19.3 + TypeScript strict
- `expo-sensors` (sensor), `expo-camera` (kamera malam + video),
  `expo-audio` (perekam EVP + metering), `jpeg-js` (decode frame untuk
  deteksi gerakan), AsyncStorage (jurnal + metadata rekaman lokal),
  `expo-file-system` + `expo-sharing` (ekspor CSV/video/audio)
- Android dulu, iOS menyusul dari codebase yang sama
- Build APK release otomatis via GitHub Actions tiap push ke `main`
  (`.github/workflows/build-apk.yml`, `assembleRelease`, JS bundle
  tertanam — APK bisa jalan sendiri tanpa server Metro)
- Ikon + splash blue glowing digenerate lokal: `python3 scripts/make-assets.py`

## Cara menjalankan

```bash
cd ~/workspace/nexsense-ghost-lab
npm install
npx expo start
```

Lalu pindai QR dengan Expo Go di HP Android untuk tes cepat sensor, atau
buat dev client:

```bash
npx expo run:android
```

(perintah kedua butuh Android SDK/NDK terpasang di mesin build.)

Cek tipe:

```bash
npm run typecheck
```

## Struktur

```
App.tsx                  Tab Lab/Kamera/EVP/Jurnal/Simulasi, state sensor & sesi
src/anomaly.ts           Baseline, formula skor anomali, penjelasan penyebab biasa
src/motion.ts            Deteksi gerakan antar-frame (grid luminance 16x12)
src/words.ts             Bank 500+ kata Spirit Box + pemilih deterministik
src/sensorInfo.ts        Penjelasan instrumen: fungsi, satuan, rentang normal
src/components/Instruments.tsx  Radar sweep, lampu K2, grafik garis live
src/storage.ts           Jurnal sesi lokal + ekspor CSV + ringkasan sesi
src/recordings.ts        Metadata rekaman EVP lokal
src/theme.ts             Warna + gaya bersama (blue glowing cyberpunk)
src/screens/             LabScreen, CameraScreen, EvpScreen, SpiritBoxScreen,
                         JournalScreen (Berkas Kasus), GuideScreen,
                         AboutScreen, OnboardingScreen
assets/                  icon.png, adaptive-icon.png, splash.png
scripts/make-assets.py   Generator ikon/splash lokal (Pillow)
```

## Batasan yang diketahui

- Sensor cahaya hanya ada di Android; di iOS ditampilkan tidak tersedia.
- Tidak semua HP punya barometer/magnetometer; aplikasi menampilkan status
  "tidak tersedia di HP ini" apa adanya, tidak mengarang angka.
- Magnetometer HP tidak terkalibrasi laboratorium; nilainya relatif
  terhadap baseline ruangan, bukan pengukuran absolut.
- Mode malam kamera adalah tint biru + senter, bukan penglihatan
  inframerah — gelap total tetap gelap.
- Deteksi gerakan memakai foto berkala, bukan analisis video real-time
  per-frame; gerakan sangat cepat di antara dua foto bisa terlewat, dan
  perubahan cahaya/HP bergeser ikut menaikkan skor.
- Grafik EVP adalah level suara dari metering, **bukan spektrogram
  frekuensi** — PCM mentah tidak tersedia di managed Expo, dan kami tidak
  mengklaim sebaliknya. Spektrogram asli butuh modul native PCM + FFT.
- Video kamera direkam apa adanya **tanpa overlay grafik sensor** dan
  bukan ekspor klip 9:16 ber-overlay — itu butuh pemrosesan video native
  yang belum ada di versi ini.
- Data sesi, rekaman, dan video hanya tersimpan lokal di HP, tidak
  dikirim ke server mana pun.

## Keamanan & etika

- Jangan masuk properti orang tanpa izin demi "investigasi".
- Ruangan yang terasa aneh (pusing, mual, bau gas) bisa jadi karbon
  monoksida atau kebocoran gas — keluar dan hubungi pihak berwenang, jangan
  disimpulkan gaib.
- Aplikasi ini alat ukur + hiburan, bukan pengganti bantuan medis atau
  spiritual.
