import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, Text, View } from 'react-native';
import DeleteAllDataButton from '../components/DeleteAllDataButton';
import { SessionRecord, sessionSummary, sessionToCsv } from '../storage';
import { ui } from '../theme';

interface Props {
  sessions: SessionRecord[];
  /** Dipanggil setelah semua data dihapus, agar state sesi dikosongkan. */
  onDataWiped: () => void;
}

/** Peringatan sebelum data sesi meninggalkan HP (audit Benteng). */
function confirmExport(kind: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      `Bagikan ${kind}?`,
      'File ini berisi data sesi investigasi lo: cap waktu, skor anomali, lonjakan sensor, dan kejadian gerakan kamera. Setelah dibagikan, penerima bisa menyalin dan meneruskannya. Lanjutkan hanya bila lo memang ingin membagikannya.',
      [
        { text: 'Batal', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Bagikan', onPress: () => resolve(true) },
      ],
      { cancelable: false },
    );
  });
}

export default function JournalScreen({ sessions, onDataWiped }: Props): React.JSX.Element {
  const [notice, setNotice] = useState<string | null>(null);

  const exportCsv = useCallback(async (session: SessionRecord): Promise<void> => {
    if (!(await confirmExport('CSV sesi'))) return;
    try {
      const uri = `${FileSystem.documentDirectory}nexsense-sesi-${session.id}.csv`;
      await FileSystem.writeAsStringAsync(uri, sessionToCsv(session));
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'text/csv' });
      } else {
        setNotice(`CSV tersimpan di ${uri}`);
      }
    } catch {
      setNotice('Ekspor CSV gagal di perangkat ini.');
    }
  }, []);

  const shareSummary = useCallback(async (session: SessionRecord): Promise<void> => {
    if (!(await confirmExport('ringkasan sesi'))) return;
    try {
      await Share.share({ message: sessionSummary(session) });
    } catch {
      setNotice('Berbagi ringkasan gagal di perangkat ini.');
    }
  }, []);

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <Text style={ui.title}>Jurnal Sesi</Text>
      <Text style={ui.honest}>
        Semua sesi tersimpan lokal di HP ini, tidak dikirim ke server mana pun. Ekspor CSV berisi
        cuplikan skor, lonjakan sensor, dan kejadian gerakan kamera dengan cap waktu.
      </Text>

      {notice ? <Text style={ui.notice}>{notice}</Text> : null}

      {sessions.length === 0 ? (
        <View style={[ui.card, { marginTop: 16 }]}>
          <Text style={ui.bullet}>
            Belum ada sesi tersimpan. Mulai sesi dari tab Lab, investigasi, lalu akhiri sesi untuk
            menyimpannya di sini.
          </Text>
        </View>
      ) : (
        sessions.map((session) => {
          const gerakan = session.spikes.filter((s) => s.kind === 'gerakan').length;
          return (
            <View key={session.id} style={[ui.card, { marginTop: 14 }]}>
              <Text style={ui.cardTitle}>
                {new Date(session.startedAt).toLocaleString('id-ID')}
              </Text>
              <Text style={ui.bullet}>Skor anomali puncak: {session.peakScore}/100</Text>
              <Text style={ui.bullet}>
                Lonjakan sensor: {session.spikes.length - gerakan} · Gerakan kamera: {gerakan}
              </Text>
              <Text style={ui.bullet}>Cuplikan data: {session.samples.length} titik</Text>
              <Pressable onPress={() => shareSummary(session)} accessibilityRole="button">
                <Text style={ui.link}>Bagikan ringkasan sesi</Text>
              </Pressable>
              <Pressable onPress={() => exportCsv(session)} accessibilityRole="button">
                <Text style={ui.link}>Ekspor CSV</Text>
              </Pressable>
            </View>
          );
        })
      )}

      <Text style={ui.sectionTitle}>Data lokal</Text>
      <View style={ui.card}>
        <Text style={ui.bullet}>
          Hapus jurnal sesi, rekaman EVP, video lokal, dan file ekspor dari HP ini secara
          permanen.
        </Text>
        <DeleteAllDataButton onWiped={onDataWiped} />
      </View>
    </ScrollView>
  );
}
