# NEXSENSE — Ghost Hunt Lab

Aplikasi investigasi anomali multi-sensor oleh **Scorpio Boyz Nex**.
Tagline: *Silent. Loyal. Next.* Identitas visual: blue glowing cyberpunk.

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
- `expo-sensors` untuk sensor, AsyncStorage untuk jurnal lokal,
  `expo-file-system` + `expo-sharing` untuk ekspor CSV
- Android dulu, iOS menyusul dari codebase yang sama
- Siap prebuild/dev client (`npx expo prebuild`) untuk modul native fase
  berikutnya (kamera malam, mikrofon PCM/FFT). Fitur sensor MVP juga jalan
  di Expo Go, tapi dev client adalah jalur resmi proyek ini.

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
App.tsx            Layar utama: skor, sensor, Jelaskan Ini, timeline,
                   simulasi, jurnal sesi
src/anomaly.ts     Baseline, formula skor anomali, penjelasan penyebab biasa
src/words.ts       Bank kata simulasi + pemilih kata deterministik
src/storage.ts     Jurnal sesi lokal (AsyncStorage) + ekspor CSV
```

## Batasan yang diketahui

- Sensor cahaya hanya ada di Android; di iOS ditampilkan tidak tersedia.
- Tidak semua HP punya barometer/magnetometer; aplikasi menampilkan status
  "tidak tersedia di HP ini" apa adanya, tidak mengarang angka.
- Magnetometer HP tidak terkalibrasi laboratorium; nilainya relatif
  terhadap baseline ruangan, bukan pengukuran absolut.
- Belum ada kamera malam, perekam EVP/spektrogram, atau ekspor klip video —
  itu fase 2.
- Data sesi hanya tersimpan lokal di HP, tidak dikirim ke server mana pun.

## Keamanan & etika

- Jangan masuk properti orang tanpa izin demi "investigasi".
- Ruangan yang terasa aneh (pusing, mual, bau gas) bisa jadi karbon
  monoksida atau kebocoran gas — keluar dan hubungi pihak berwenang, jangan
  disimpulkan gaib.
- Aplikasi ini alat ukur + hiburan, bukan pengganti bantuan medis atau
  spiritual.
