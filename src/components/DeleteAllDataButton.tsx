import React, { useCallback, useState } from 'react';
import { Alert, Pressable, Text } from 'react-native';
import { ui } from '../theme';
import { wipeAllData } from '../wipe';

interface Props {
  /** Dipanggil setelah penghapusan selesai, agar layar mengosongkan state-nya. */
  onWiped: () => void;
}

/** Tombol "Hapus semua data" dengan konfirmasi — audit Benteng. */
export default function DeleteAllDataButton({ onWiped }: Props): React.JSX.Element {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const confirm = useCallback((): void => {
    Alert.alert(
      'Hapus semua data?',
      'Jurnal sesi, rekaman EVP, video lokal, dan file ekspor CSV di HP ini akan dihapus permanen dan tidak bisa dikembalikan. Onboarding akan tampil lagi saat aplikasi dibuka berikutnya.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus semua',
          style: 'destructive',
          onPress: () => {
            setBusy(true);
            wipeAllData()
              .then(() => {
                setDone(true);
                onWiped();
              })
              .catch(() => undefined)
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  }, [onWiped]);

  return (
    <>
      <Pressable
        style={[ui.buttonDanger, busy && ui.buttonDisabled]}
        onPress={confirm}
        disabled={busy}
        accessibilityRole="button"
      >
        <Text style={ui.buttonText}>{busy ? 'Menghapus…' : 'Hapus semua data'}</Text>
      </Pressable>
      {done ? (
        <Text style={ui.notice}>
          Semua data lokal terhapus: jurnal, rekaman EVP, video, dan ekspor CSV.
        </Text>
      ) : null}
    </>
  );
}
