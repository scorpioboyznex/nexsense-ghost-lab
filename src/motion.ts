/**
 * Deteksi gerakan antar-frame yang benar-benar jalan di managed Expo.
 *
 * Cara kerja jujur: kamera mengambil foto berkala kualitas rendah, foto
 * di-decode (JPEG murni JS), lalu diringkas jadi grid luminance kasar
 * 16x12. Skor gerakan = rata-rata selisih absolut luminance antar dua
 * frame berurutan, dinormalkan 0-100.
 *
 * Batasan: ini deteksi perubahan gambar, bukan deteksi makhluk. Cahaya
 * berubah, HP bergeser, atau orang lewat semuanya menaikkan skor.
 * Foto analisis tidak disimpan — hanya grid angka yang dibandingkan.
 */
import { decode } from 'jpeg-js';

export const GRID_W = 16;
export const GRID_H = 12;

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64ToBytes(base64: string): Uint8Array {
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  const len = Math.floor((clean.length * 3) / 4);
  const bytes = new Uint8Array(len);
  let pos = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = B64.indexOf(clean[i] ?? 'A');
    const b = B64.indexOf(clean[i + 1] ?? 'A');
    const c = clean[i + 2] === '=' ? 0 : B64.indexOf(clean[i + 2] ?? 'A');
    const d = clean[i + 3] === '=' ? 0 : B64.indexOf(clean[i + 3] ?? 'A');
    if (pos < len) bytes[pos++] = (a << 2) | (b >> 4);
    if (pos < len && clean[i + 2] !== '=') bytes[pos++] = ((b & 15) << 4) | (c >> 2);
    if (pos < len && clean[i + 3] !== '=') bytes[pos++] = ((c & 3) << 6) | d;
  }
  return bytes.subarray(0, pos);
}

/** Ringkas foto JPEG base64 menjadi grid luminance 0-255 (16x12). */
export function luminanceGridFromJpegBase64(base64: string): number[] | null {
  try {
    const bytes = base64ToBytes(base64);
    const img = decode(bytes, { useTArray: true, formatAsRGBA: true });
    const { width, height, data } = img;
    if (!width || !height || data.length < width * height * 4) return null;
    const grid: number[] = new Array(GRID_W * GRID_H).fill(0);
    const counts: number[] = new Array(GRID_W * GRID_H).fill(0);
    // Sampling kasar: ambil tiap N piksel agar cepat di HP kelas bawah.
    const stepX = Math.max(1, Math.floor(width / (GRID_W * 8)));
    const stepY = Math.max(1, Math.floor(height / (GRID_H * 8)));
    for (let y = 0; y < height; y += stepY) {
      const gy = Math.min(GRID_H - 1, Math.floor((y / height) * GRID_H));
      for (let x = 0; x < width; x += stepX) {
        const gx = Math.min(GRID_W - 1, Math.floor((x / width) * GRID_W));
        const idx = (y * width + x) * 4;
        const r = data[idx] ?? 0;
        const g = data[idx + 1] ?? 0;
        const b = data[idx + 2] ?? 0;
        const cell = gy * GRID_W + gx;
        grid[cell] = (grid[cell] ?? 0) + 0.2126 * r + 0.7152 * g + 0.0722 * b;
        counts[cell] = (counts[cell] ?? 0) + 1;
      }
    }
    return grid.map((sum, i) => sum / Math.max(1, counts[i] ?? 1));
  } catch {
    return null;
  }
}

export interface MotionResult {
  /** 0-100, rata-rata selisih luminance ternormalkan. */
  score: number;
  /** Sel grid dengan perubahan terbesar (indeks 0..191), untuk indikator posisi kasar. */
  hottestCell: number;
  /** Rata-rata luminance frame terbaru 0-255 (indikator gelap/terang). */
  brightness: number;
}

export function compareGrids(prev: number[], next: number[]): MotionResult {
  let total = 0;
  let hottest = 0;
  let hottestDiff = -1;
  let bright = 0;
  const n = Math.min(prev.length, next.length);
  for (let i = 0; i < n; i++) {
    const diff = Math.abs((next[i] ?? 0) - (prev[i] ?? 0));
    total += diff;
    bright += next[i] ?? 0;
    if (diff > hottestDiff) {
      hottestDiff = diff;
      hottest = i;
    }
  }
  const avgDiff = n > 0 ? total / n : 0;
  // Selisih rata-rata 25/255 sudah perubahan besar -> petakan jenuh ke 100.
  const score = Math.round(100 * (1 - Math.exp(-avgDiff / 12)));
  return { score, hottestCell: hottest, brightness: n > 0 ? bright / n : 0 };
}

export interface MotionCluster {
  /** Kotak pembatas area gerakan dalam fraksi 0..1 dari frame. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Pusat massa gerakan, fraksi 0..1. */
  cx: number;
  cy: number;
  /** Jumlah sel aktif di atas ambang. */
  cells: number;
}

/**
 * Kelompokkan sel grid yang berubah signifikan menjadi satu kotak pelacak
 * untuk overlay SLS kamera. Ini kotak area perubahan gambar — figur garis
 * yang digambar di atasnya adalah visualisasi, bukan deteksi tubuh asli.
 */
export function motionCluster(prev: number[], next: number[], threshold = 18): MotionCluster | null {
  let minX = GRID_W;
  let maxX = -1;
  let minY = GRID_H;
  let maxY = -1;
  let cells = 0;
  let sumX = 0;
  let sumY = 0;
  let sumW = 0;
  for (let i = 0; i < Math.min(prev.length, next.length); i++) {
    const diff = Math.abs((next[i] ?? 0) - (prev[i] ?? 0));
    if (diff < threshold) continue;
    const gx = i % GRID_W;
    const gy = Math.floor(i / GRID_W);
    cells += 1;
    minX = Math.min(minX, gx);
    maxX = Math.max(maxX, gx);
    minY = Math.min(minY, gy);
    maxY = Math.max(maxY, gy);
    sumX += (gx + 0.5) * diff;
    sumY += (gy + 0.5) * diff;
    sumW += diff;
  }
  if (cells === 0 || sumW === 0) return null;
  return {
    x: minX / GRID_W,
    y: minY / GRID_H,
    w: (maxX - minX + 1) / GRID_W,
    h: (maxY - minY + 1) / GRID_H,
    cx: sumX / sumW / GRID_W,
    cy: sumY / sumW / GRID_H,
    cells,
  };
}
