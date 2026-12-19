/**
 * Bank kata mode simulasi.
 *
 * Ini hiburan murni: kata dipilih secara deterministik dari bank kata ini
 * berdasarkan perubahan pembacaan sensor. Bukan komunikasi roh, bukan
 * pesan dari jin/hantu. Label itu ditampilkan jelas di UI.
 */
export const WORD_BANK: readonly string[] = [
  'gelap', 'dingin', 'sunyi', 'bayangan', 'langkah', 'bisik', 'pintu', 'jendela',
  'angin', 'malam', 'sepi', 'jauh', 'dekat', 'atas', 'bawah', 'belakang',
  'depan', 'kiri', 'kanan', 'tangga', 'lorong', 'kamar', 'dapur', 'halaman',
  'pohon', 'hujan', 'kabut', 'bulan', 'bintang', 'lampu', 'lilin', 'asap',
  'tanah', 'air', 'api', 'batu', 'kayu', 'besi', 'kaca', 'cermin',
  'suara', 'napas', 'jantung', 'mata', 'tangan', 'kaki', 'wajah', 'rambut',
  'putih', 'hitam', 'merah', 'biru', 'hijau', 'kuning', 'abu', 'perak',
  'pulang', 'pergi', 'tunggu', 'dengar', 'lihat', 'rasa', 'ingat', 'lupa',
  'tidur', 'bangun', 'mimpi', 'nyata', 'rahasia', 'cerita', 'nama', 'waktu',
  'dulu', 'nanti', 'sekarang', 'selalu', 'tidak', 'ya', 'mungkin', 'entah',
  'rumah', 'desa', 'kota', 'sungai', 'gunung', 'hutan', 'laut', 'jalan',
  'jembatan', 'sumur', 'kubur', 'pohon beringin', 'bambu', 'melati', 'kemenyan', 'dupa',
  'genderuwo', 'kuntilanak', 'pocong', 'memedi', 'lelembut', 'jurig', 'dhemit', 'wewe',
];

/**
 * Pilih kata dari bank berdasarkan nilai sensor. Deterministik: nilai yang
 * sama menghasilkan kata yang sama — bukti bahwa ini fungsi matematika
 * biasa, bukan entitas yang berbicara.
 */
export function pickSimulatedWord(sensorValue: number, salt: number): string {
  const scaled = Math.abs(Math.round(sensorValue * 100) + salt * 7919);
  const index = scaled % WORD_BANK.length;
  return WORD_BANK[index] ?? 'sunyi';
}
