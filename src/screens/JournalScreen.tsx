import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import DeleteAllDataButton from '../components/DeleteAllDataButton';
import { SessionRecord, sessionSummary, sessionToCsv, updateSessionMeta } from '../storage';
import { COLORS, ui } from '../theme';

interface Props {
  sessions: SessionRecord[];
  /** Dipanggil setelah semua data dihapus, agar state sesi dikosongkan. */
  onDataWiped: () => void;
  /** Dipanggil setelah metadata berkas kasus diperbarui. */
  onSessionsChanged: (sessions: SessionRecord[]) => void;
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

export default function JournalScreen({ sessions, onDataWiped, onSessionsChanged }: Props): React.JSX.Element {
  const [notice, setNotice] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: '', location: '', notes: '' });

  const startEdit = useCallback((session: SessionRecord): void => {
    setEditingId(session.id);
    setDraft({
      title: session.title ?? '',
      location: session.location ?? '',
      notes: session.notes ?? '',
    });
  }, []);

  const saveEdit = useCallback(async (): Promise<void> => {
    if (!editingId) return;
    const next = await updateSessionMeta(editingId, draft);
    onSessionsChanged(next);
    setEditingId(null);
    setNotice('Berkas kasus diperbarui.');
  }, [editingId, draft, onSessionsChanged]);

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
      <Text style={ui.title}>Berkas Kasus</Text>
      <Text style={ui.honest}>
        Setiap sesi investigasi menjadi berkas kasus: beri judul, lokasi, dan catatan. Semua
        tersimpan lokal di HP ini, tidak dikirim ke server mana pun.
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
                {session.title || 'Berkas tanpa judul'}
              </Text>
              <Text style={ui.bullet}>
                {new Date(session.startedAt).toLocaleString('id-ID')}
                {session.location ? ` · ${session.location}` : ''}
              </Text>
              {session.notes ? <Text style={ui.bullet}>Catatan: {session.notes}</Text> : null}
              <Text style={ui.bullet}>Skor anomali puncak: {session.peakScore}/100</Text>
              <Text style={ui.bullet}>
                Lonjakan sensor: {session.spikes.length - gerakan} · Gerakan kamera: {gerakan}
              </Text>
              <Text style={ui.bullet}>Cuplikan data: {session.samples.length} titik</Text>
              {editingId === session.id ? (
                <View>
                  <TextInput
                    style={styles.input}
                    placeholder="Judul kasus, mis. Rumah kosong gang 3"
                    placeholderTextColor={COLORS.faint}
                    value={draft.title}
                    onChangeText={(title) => setDraft((d) => ({ ...d, title }))}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Lokasi, mis. Depok, kamar belakang"
                    placeholderTextColor={COLORS.faint}
                    value={draft.location}
                    onChangeText={(location) => setDraft((d) => ({ ...d, location }))}
                  />
                  <TextInput
                    style={[styles.input, { minHeight: 64 }]}
                    placeholder="Catatan investigator: penyebab biasa, siapa hadir, kejadian"
                    placeholderTextColor={COLORS.faint}
                    value={draft.notes}
                    multiline
                    onChangeText={(notes) => setDraft((d) => ({ ...d, notes }))}
                  />
                  <Pressable style={ui.button} onPress={saveEdit} accessibilityRole="button">
                    <Text style={ui.buttonText}>Simpan berkas kasus</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable onPress={() => startEdit(session)} accessibilityRole="button">
                  <Text style={ui.link}>Edit judul / lokasi / catatan</Text>
                </Pressable>
              )}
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


const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    color: COLORS.text,
    marginTop: 10,
    backgroundColor: '#020617',
  },
});
