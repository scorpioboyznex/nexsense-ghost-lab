/**
 * Bank kata Spirit Box / simulasi NEXSENSE — 500+ kata Bahasa Indonesia
 * dan folklore Nusantara, dikelompokkan per kategori.
 *
 * Ini hiburan murni: kata dipilih dari bank ini berdasarkan perubahan
 * pembacaan sensor (lihat SpiritBoxScreen). Bukan komunikasi roh, bukan
 * pesan dari jin/hantu. Label itu ditampilkan jelas di UI, dan pemicu
 * kata (sensor apa yang berubah) selalu ditunjukkan ke pengguna.
 */

const TEMPAT = [
  'kamar', 'dapur', 'lorong', 'tangga', 'halaman', 'jembatan', 'sumur', 'kubur',
  'hutan', 'sungai', 'gunung', 'laut', 'jalan', 'desa', 'kota', 'rumah',
  'gudang', 'loteng', 'teras', 'pintu', 'jendela', 'atap', 'dinding', 'lantai',
  'sudut', 'kolong', 'belakang rumah', 'pohon beringin', 'bambu', 'sawah', 'kebun', 'pasar',
  'sekolah', 'kantor', 'pabrik', 'stasiun', 'pelabuhan', 'menara', 'gua', 'lembah',
  'tebing', 'pantai', 'danau', 'rawa', 'padang', 'bukit', 'jurang', 'terowongan',
  'ruang tamu', 'kamar mandi', 'garasi', 'balkon', 'serambi', 'pendopo', 'joglo', 'gubuk',
  'warung', 'masjid', 'gereja', 'pura', 'vihara', 'makam', 'pemakaman', 'bangunan tua',
];

const BENDA = [
  'lampu', 'lilin', 'cermin', 'kaca', 'besi', 'kayu', 'batu', 'kunci',
  'rantai', 'tali', 'pisau', 'jarum', 'benang', 'kain', 'baju', 'sepatu',
  'topi', 'payung', 'tongkat', 'keris', 'gamelan', 'gendang', 'suling', 'lonceng',
  'jam', 'buku', 'surat', 'foto', 'lukisan', 'kursi', 'meja', 'lemari',
  'ranjang', 'bantal', 'selimut', 'tirai', 'karpet', 'tangga kayu', 'pagar', 'gerbang',
  'roda', 'perahu', 'kereta', 'sepeda', 'motor', 'mobil', 'kapal', 'pesawat',
  'telepon', 'radio', 'televisi', 'kamera', 'senter', 'baterai', 'kabel', 'mesin',
  'kuali', 'piring', 'gelas', 'sendok', 'ember', 'keranjang', 'karung', 'kotak',
  'peti', 'koper', 'tas', 'dompet', 'cincin', 'kalung', 'gelang', 'anting',
  'payung hitam', 'sapu', 'cangkul', 'kapak', 'gergaji', 'palu', 'paku', 'sekrup',
];

const SIFAT = [
  'gelap', 'terang', 'dingin', 'panas', 'hangat', 'sunyi', 'sepi', 'ramai',
  'jauh', 'dekat', 'tinggi', 'rendah', 'besar', 'kecil', 'panjang', 'pendek',
  'berat', 'ringan', 'keras', 'lembut', 'kasar', 'halus', 'tajam', 'tumpul',
  'cepat', 'lambat', 'kuat', 'lemah', 'tua', 'muda', 'baru', 'lama',
  'bersih', 'kotor', 'basah', 'kering', 'penuh', 'kosong', 'dalam', 'dangkal',
  'lebar', 'sempit', 'tebal', 'tipis', 'putih', 'hitam', 'merah', 'biru',
  'hijau', 'kuning', 'abu', 'perak', 'emas', 'cokelat', 'ungu', 'jingga',
  'aneh', 'asing', 'akrab', 'tenang', 'gelisah', 'berani', 'takut', 'sabar',
];

const KERJA = [
  'pergi', 'pulang', 'datang', 'tunggu', 'dengar', 'lihat', 'rasa', 'ingat',
  'lupa', 'tidur', 'bangun', 'mimpi', 'jalan', 'lari', 'duduk', 'berdiri',
  'jatuh', 'naik', 'turun', 'masuk', 'keluar', 'buka', 'tutup', 'kunci pintu',
  'ketuk', 'panggil', 'jawab', 'tanya', 'bicara', 'bisik', 'teriak', 'tangis',
  'tawa', 'senyum', 'nyanyi', 'tari', 'main', 'kerja', 'belajar', 'mengajar',
  'makan', 'minum', 'masak', 'cuci', 'sapu lantai', 'tulis', 'baca', 'gambar',
  'ambil', 'beri', 'simpan', 'buang', 'cari', 'temu', 'sembunyi', 'kejar',
  'pegang', 'lepas', 'tarik', 'dorong', 'angkat', 'letak', 'geser', 'putar',
  'sentuh', 'peluk', 'pukul', 'tendang', 'lompat', 'renang', 'terbang', 'berhenti',
  'lanjut', 'mulai', 'selesai', 'ulang', 'coba', 'pilih', 'putuskan', 'diam saja',
];

const ALAM = [
  'angin', 'hujan', 'kabut', 'bulan', 'bintang', 'matahari', 'awan', 'petir',
  'guntur', 'kilat', 'pelangi', 'embun', 'salju', 'api', 'asap', 'abu vulkanik',
  'tanah', 'air', 'batu karang', 'pasir', 'lumpur', 'debu', 'daun', 'ranting',
  'akar', 'bunga', 'melati', 'mawar', 'anggrek', 'kemenyan', 'dupa', 'pohon',
  'rumput', 'lumut', 'jamur', 'kupu-kupu', 'burung', 'kucing', 'anjing', 'kuda',
  'ular', 'ikan', 'kelelawar', 'burung hantu', 'gagak', 'semut', 'lebah', 'capung',
  'ombak', 'arus', 'mata air', 'air terjun', 'telaga', 'kolam', 'sumur tua', 'purnama',
];

const TUBUH = [
  'mata', 'tangan', 'kaki', 'wajah', 'rambut', 'kepala', 'leher', 'bahu',
  'dada', 'punggung', 'perut', 'jantung', 'napas', 'darah', 'tulang', 'kulit',
  'bibir', 'gigi', 'lidah', 'telinga', 'hidung', 'pipi', 'dahi', 'dagu',
  'jari', 'kuku', 'lutut', 'siku', 'pinggang', 'suara', 'bayangan', 'langkah',
];

const WAKTU_ARAH = [
  'malam', 'pagi', 'siang', 'sore', 'senja', 'tengah malam', 'subuh', 'fajar',
  'dulu', 'nanti', 'sekarang', 'selalu', 'tidak pernah', 'kadang', 'sering', 'jarang',
  'atas', 'bawah', 'belakang', 'depan', 'kiri', 'kanan', 'utara', 'selatan',
  'timur', 'barat', 'tengah', 'pinggir', 'dalam ruangan', 'luar', 'seberang', 'samping',
  'kemarin', 'besok', 'lusa', 'minggu lalu', 'tahun lalu', 'musim hujan', 'musim kemarau', 'bulan purnama',
];

const FOLKLORE = [
  'genderuwo', 'kuntilanak', 'pocong', 'memedi', 'lelembut', 'jurig', 'dhemit', 'wewe gombel',
  'sundel bolong', 'banaspati', 'kemamang', 'palasik', 'kuyang', 'tuyul', 'babi ngepet', 'siluman',
  'peri', 'jin', 'setan', 'iblis', 'roh', 'arwah', 'hantu', 'mahluk halus',
  'penunggu', 'penghuni', 'leluhur', 'nenek moyang', 'dukun', 'santet', 'guna-guna', 'jimat',
  'pusaka', 'keramat', 'angker', 'wingit', 'gaib', 'mistis', 'kutukan', 'berkah',
  'sesaji', 'ritual', 'mantra', 'doa', 'ruqyah', 'azimat', 'pagar gaib', 'penjaga tempat',
];

const EMOSI = [
  'sedih', 'gembira', 'marah', 'rindu', 'cinta', 'benci', 'malu', 'bangga',
  'kecewa', 'harap', 'putus asa', 'lega', 'kaget', 'heran', 'bingung', 'yakin',
  'ragu', 'percaya', 'curiga', 'waswas', 'damai', 'kacau', 'hampa', 'lelah',
  'semangat', 'sakit', 'sehat', 'lapar', 'haus', 'mengantuk', 'terjaga', 'waspada',
  'lengah', 'nyaman', 'resah', 'khawatir', 'puas', 'jengkel', 'haru', 'bangkit',
];

const ORANG = [
  'anak', 'ibu', 'ayah', 'nenek', 'kakek', 'kakak', 'adik', 'teman',
  'tetangga', 'tamu', 'orang asing', 'penjaga', 'petani', 'nelayan', 'guru', 'murid',
  'dokter', 'perawat', 'polisi', 'tentara', 'raja', 'ratu', 'pangeran', 'putri',
  'pencuri', 'pemburu', 'pengembara', 'peziarah', 'saksi', 'korban', 'pahlawan', 'penjahat',
  'wanita', 'pria', 'gadis', 'pemuda', 'janda', 'duda', 'yatim', 'keluarga',
];

const LAIN = [
  'ya', 'tidak', 'mungkin', 'entah', 'benar', 'salah', 'rahasia', 'cerita',
  'nama', 'waktu', 'janji', 'hutang', 'harta', 'warisan', 'tanah pusaka', 'tanda',
  'jejak', 'bekas', 'sisa', 'awal', 'akhir', 'bab', 'halaman buku', 'angka',
  'satu', 'dua', 'tiga', 'tujuh', 'sembilan', 'seribu', 'diam', 'bunyi',
  'gema', 'hening', 'riuh', 'derit', 'dentang', 'gemerisik', 'sinyal', 'frekuensi',
];

export const WORD_BANK: readonly string[] = Array.from(
  new Set([
    ...TEMPAT, ...BENDA, ...SIFAT, ...KERJA, ...ALAM,
    ...TUBUH, ...WAKTU_ARAH, ...FOLKLORE, ...EMOSI, ...ORANG, ...LAIN,
  ]),
);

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
