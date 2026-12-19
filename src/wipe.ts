import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { EVP_KEY } from './recordings';
import { ONBOARDING_KEY, SESSIONS_KEY } from './storage';

/**
 * Hapus SEMUA data lokal NEXSENSE: jurnal sesi, metadata + file rekaman EVP,
 * video lokal, file CSV ekspor, dan flag onboarding (onboarding tampil lagi
 * saat aplikasi dibuka berikutnya). Tidak ada data di server, jadi ini
 * benar-benar menghapus semuanya. Setiap langkah idempotent dan kegagalan
 * satu langkah tidak menghentikan langkah lain.
 */
export async function wipeAllData(): Promise<void> {
  for (const key of [SESSIONS_KEY, EVP_KEY, ONBOARDING_KEY]) {
    await AsyncStorage.removeItem(key).catch(() => undefined);
  }

  const base = FileSystem.documentDirectory;
  if (!base) return;

  for (const dir of ['evp/', 'video/', 'bukti/']) {
    await FileSystem.deleteAsync(`${base}${dir}`, { idempotent: true }).catch(() => undefined);
  }

  try {
    const entries = await FileSystem.readDirectoryAsync(base);
    for (const name of entries) {
      if (name.startsWith('nexsense-sesi-') && name.endsWith('.csv')) {
        await FileSystem.deleteAsync(`${base}${name}`, { idempotent: true }).catch(
          () => undefined,
        );
      }
    }
  } catch {
    // Direktori tidak terbaca — metadata sudah terhapus, lanjut saja.
  }
}
